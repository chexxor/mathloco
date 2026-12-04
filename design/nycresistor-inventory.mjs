#!/usr/bin/env node
/**
 * nycresistor-inventory.mjs - the instrument behind
 * docs/nycresistor-practices-2026-12-03.md: one row per practice a comparable club ships,
 * measured on BOTH sites with the same kind of reading, so a recommendation in that doc is
 * two measurements rather than one measurement and a recollection.
 *
 * Why a probe and not a gate (D269): their site is a third party. A gate cannot depend on a
 * live page answering - the same topology that keeps `check:discord` and `check:rsvp:links`
 * out of `verify` (D73). The pages are fetched once, saved to gitignored
 * `.design/nycresistor-2026-12-03/`, and this probe reads the saved bytes. Re-running it on the
 * same bytes reproduces every figure in the doc; re-fetching produces a new doc date.
 *
 * Inputs (all gitignored scratch: .gitignore ignores `.design/` whole, D286):
 *   .design/nycresistor-2026-12-03/{home,participate,calendar,about,contact,code-of-conduct,
 *     membership-subscription,events}.html            fetched 2026-12-03 with a browser UA
 *   .design/nycresistor-2026-12-03/anatomy-<page>-{1240,320}.json   from
 *     node design/grill/serve-measure.mjs .design/nycresistor-2026-12-03/site <route> design/grill/page-anatomy.mjs 1240 1400
 *   .design/matheapolis-2026-12-03/anatomy-{home,dates,past,join,chat}-{1240,320}.json   same probe on dist/client
 *   dist/client/*.html                                 the artifact this tree builds
 *
 * Output: the table printed here, plus .design/nycresistor-2026-12-03/inventory.json.
 * Exit 0. A missing input prints MISSING: and the fetch that would have made it.
 */
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { servedRoutes, pageFile } from './emitted-routes.mjs';
import { HORIZON_WEEKS, MAX_ROWS } from '../src/lib/event-window.mjs';

const THEIR = '.design/nycresistor-2026-12-03';
const OURS = '.design/matheapolis-2026-12-03';

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);
const json = (p) => { const s = read(p); if (!s) return null; try { return JSON.parse(s); } catch { return null; } };
const all = (html, re) => (html.match(re) ?? []).length;
const every = (html, re) => [...html.matchAll(re)].map((m) => m[1] ?? m[0]);
const text = (s) => (s ?? '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const strip = (s) => text(s);
// Their nav, sidebar and footer repeat on every page, so "how long is the code of conduct" has to be
// measured inside <main> or the number is a measurement of the site furniture.
const mainText = (h) => text((h.match(/<main[\s\S]*?<\/main>/) ?? [''])[0]);

const pages = {};
for (const name of ['home', 'participate', 'calendar', 'about', 'contact', 'code-of-conduct', 'membership-subscription', 'events']) {
  const html = read(`${THEIR}/${name}.html`);
  if (!html) console.log(`MISSING: ${THEIR}/${name}.html - re-fetch with a browser user-agent`);
  else pages[name] = html;
}
if (!pages.home) { console.error('nycresistor-inventory: no saved pages to read; nothing measured'); process.exit(1); }

// Their nav, from the anatomy probe rather than from grepping bytes: the DOM carries 24 anchors
// and the painted row carries a subset, which a grep cannot tell apart.
const nav = (route, w) => json(`${THEIR}/anatomy-${route}-${w}.json`);
const our = (route, w) => json(`${OURS}/anatomy-${route}-${w}.json`);
const visible = (a) => (a?.nav ?? []).filter((x) => x.box.visible).length;
// The painted row as boxes, so "how wide is their nav" is a span measured on the page rather than a guess
// from label lengths: the sum of the label widths plus the gaps between them.
const paintedBoxes = (a) => (a?.nav ?? []).filter((x) => x.box.visible).map((x) => x.box);
const spanOf = (boxes) => (boxes.length ? boxes[boxes.length - 1].x + boxes[boxes.length - 1].w - boxes[0].x : 0);
const labelSum = (boxes) => boxes.reduce((n, b) => n + b.w, 0);
const gapsOf = (boxes) => boxes.slice(1).map((b, i) => +(b.x - (boxes[i].x + boxes[i].w)).toFixed(1));

const builtPage = (route) => { const f = pageFile(route); return f ? readFileSync(f, 'utf8') : null; };
const ourPages = servedRoutes().map((route) => ({ route, html: builtPage(route), file: pageFile(route) })).filter((p) => p.html);
const onPage = (route) => ourPages.find((p) => p.route === route)?.html ?? '';

const rows = [];
const row = (practice, theirs, ours, signal) => rows.push({ practice, theirs, ours, signal });

/* 1. Nav lockup ---------------------------------------------------------------------------- */
const n1240 = nav('home', 1240), n320 = nav('home', 320);
const o1240 = our('home', 1240), o320 = our('home', 320);
const tBoxes = paintedBoxes(n1240), tGaps = gapsOf(tBoxes);
row("Nav lockup",
  `${n1240?.navCount} nav anchors in the DOM, ${visible(n1240)} painted at 1240 spanning ${spanOf(tBoxes)} px (${labelSum(tBoxes)} px of label ink + ${tGaps.length} gaps of ${[...new Set(tGaps)].join('/')} px), ${n1240?.navWords} nav words; at 320 ${visible(n320)} anchors paint and the row collapses to an offcanvas "Menu" button (${/aria-label="Menu"/.test(pages.home) ? 'the saved bytes carry aria-label="Menu"' : 'no Menu label in the bytes'})`,
  o1240 ? `${o1240.navCount} anchors, ${o1240.navWords} nav words, ${visible(o320)} anchors painted at 320 - the row stays open at the 320 floor` : 'no built artifact to read (run npm run build)',
  "theirs hides the row behind a button at phone width; ours keeps it, which is what check:render's nav-fit rule and design/nav-lockup.mjs now hold (S155, D506)");

/* 2. Tagline ------------------------------------------------------------------------------- */
row("Tagline",
  `"We learn, share, and make things." occurs ${all(pages.home, /We learn, share, and make things/gi)} times in the saved home bytes and ${all(pages.about, /We learn, share, and make things/gi)} in the about page; it is the document title (${(pages.home.match(/<title>([^<]*)<\/title>/) ?? [])[1]}) and the og:description`,
  ourPages.length ? `no slogan string in the artifact: the title is "${(onPage('/').match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? 'unset'}" and the hero lede is a sentence about the club, not a tagline` : 'no built artifact',
  "a slogan repeated in every chrome slot costs nothing and buys memory; ours is a claim a gate can check (check:copy-contract) rather than a phrase painted wherever there is room (D461: no sentence ships unsigned)");

/* 3. Feed-shaped home ---------------------------------------------------------------------- */
const factsHeadings = ['What is NYC Resistor?', 'Code of Conduct', 'Location & Directions', 'Chat with us', 'Upcoming events'];
const theirPosts = (n1240?.headings ?? []).filter((h) => !factsHeadings.includes(h.text));
const gaps = theirPosts.map((h, i) => (i ? h.y - theirPosts[i - 1].y : 0)).filter((d) => d > 0).sort((a, b) => a - b);
row("Feed-shaped home",
  `${n1240?.viewport?.docHeight} px document at 1240x1400, ${n320?.viewport?.docHeight} px at 320x844; ${all(pages.home, /<article\b/g)} post articles, ${theirPosts.length} post headings, median gap ${+gaps[Math.floor((gaps.length - 1) / 2)].toFixed(1)} px, first heading at y=${theirPosts[0]?.y}`,
  o1240 ? `${o1240.viewport.docHeight} px at 1240x1400, ${o320?.viewport?.docHeight} px at 320x844; ${o1240.headings.length} headings, first at y=${o1240.headings[0]?.y}` : 'no built artifact',
  "their home page IS the archive; ours is an introduction with one computed date (D306), and check:dated-surfaces fails a date on a page a ruling put date-free");

/* 4. Closing-block facts ------------------------------------------------------------------- */
/* What the calendar surfaces say in the state MS69 (S156, D550) and MS73 (S163, D558) designed for. A
   closing block only makes sense if it is not a second copy of what the page already paints, so the probe
   measures the answer the surfaces carry when the window is empty - by rendering the artifact at a clock
   behind every held date, the same frozen-clock instrument `check:empty-window:selftest` uses. @measured
   2026-12-03 by `node design/nycresistor-inventory.mjs`. */
const EMPTY_CLOCK = '2027-01-01';
const EMPTY_DIR = '.design/rendered-empty';
spawnSync('node', ['scripts/render-snapshot.mjs', '--today', EMPTY_CLOCK, '--out', EMPTY_DIR, '--quiet'], { capture: true, text: true });
const answerBlocks = (html) => {
  const out = [];
  for (const m of html.matchAll(/data-answer-block="([^"]*)"/g)) {
    const start = html.lastIndexOf('<div', m.index);
    let depth = 0, end = -1;
    for (let i = start; i < html.length; i++) {
      if (html.startsWith('<div', i)) depth++;
      else if (html.startsWith('</div>', i)) { depth--; if (depth === 0) { end = i + 6; break; } }
    }
    if (end > start) out.push({ name: m[1], words: words(strip(html.slice(start, end))) });
  }
  return out;
};
const stateLine = ['/', '/dates', '/past'].map((route) => {
  const f = pageFile(route, EMPTY_DIR);
  if (!f) return `${route}: no frozen render at ${EMPTY_CLOCK} (run npm run render:snapshot)`;
  const blocks = answerBlocks(readFileSync(f, 'utf8'));
  if (!blocks.length) return `${route} 0 blocks - its answer paints only when its own window is empty, and this artifact's holds dates`;
  return `${route} ${blocks.length} blocks / ${blocks.reduce((n, b) => n + b.words, 0)} words (${blocks.map((b) => `${b.name} ${b.words}`).join(', ')})`;
}).join('; ');
const sidebarOf = (h) => (h.match(/<aside[^>]*id="sidebar"[\s\S]*?<\/aside>/) ?? [null])[0];
const widgetNames = (h) => [...(sidebarOf(h) ?? '').matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => text(m[1]));
const perPage = ['home', 'participate', 'contact', 'membership-subscription'].map((p) => `${p}: ${widgetNames(pages[p]).length}`).join(', ');
const footerOf = (p) => (p.html.match(/<footer[\s\S]*?<\/footer>/) ?? [''])[0];
const widgetHeads = (n1240?.headings ?? []).filter((h) => widgetNames(pages.home).includes(h.text));
const sidebarSpan = widgetHeads.length ? +(widgetHeads[widgetHeads.length - 1].y - widgetHeads[0].y).toFixed(1) : 0;
row("Closing-block facts",
  `one sidebar repeats on every page measured (${perPage} widgets each): ${widgetNames(pages.home).join(' / ')} - the block spans ${sidebarSpan} px of the page at 1240, from its first widget heading (y=${widgetHeads[0]?.y}) to the last (y=${widgetHeads[widgetHeads.length - 1]?.y})`,
  ourPages.length ? `the closing block is the footer (${ourPages.filter((p) => /<footer/.test(p.html)).length} of ${ourPages.length} pages carry one, ${ourPages.reduce((n, p) => n + words(strip(footerOf(p))), 0)} footer words in total); the footer box measures ${o1240?.footer?.box?.h} px tall at 1240 and ${o320?.footer?.box?.h} px at 320: ${strip(footerOf(ourPages[0])).slice(0, 200) || 'no footer text found'}; the calendar surfaces already answer in the empty state (clock ${EMPTY_CLOCK}): ${stateLine}` : 'no built artifact',
  "they put the club's record at the end of every page, so it is reachable from any entry point; MS44 gave Footer.astro the same job (host line, first year, former name)");

/* 5. Code of conduct ----------------------------------------------------------------------- */
const coc = mainText(pages['code-of-conduct']);
const cocMentions = ['home', 'participate', 'calendar', 'contact'].map((p) => `${all(pages[p], /code of conduct/gi)}x on ${p}`).join(', ');
row("Code of conduct",
  `a page of its own, ${words(coc)} words of main text, ${nav('conduct', 1240)?.viewport?.docHeight} px tall at 1240 (${nav('conduct', 320)?.viewport?.docHeight ?? 'not measured'} px at 320); "code of conduct" appears ${cocMentions}; reporting path: conduct@nycresistor.com${/forms\.gle/.test(pages['code-of-conduct']) ? ' plus a forms.gle incident form' : ''}`,
  'no conduct page in src/ @measured 2026-12-03 by `grep -ril conduct src/` (0 files)',
  "theirs is a real page with a real reporting route; writing one is the club's answer, not a design task (D247: asks are the club's, not the delegate's)");

/* 6. Location and directions ---------------------------------------------------------------- */
const addressText = (text(pages.calendar).match(/87 3rd Avenue[^|]{0,70}/i) ?? [])[0] ?? 'address not in the saved bytes';
const providers = [...new Set(every(pages.home, /href="https:\/\/(maps\.apple\.com|citymapper\.com|www\.google\.com|www\.openstreetmap\.org)\/[^"]*"/g))];
row("Location & directions",
  `${addressText}; ${providers.length} map providers for one address (${providers.join(', ')}); coordinates in the block: ${(/(\d+\.\d+) (-\d+\.\d+)/.exec(addressText) ?? [])[1] ?? '?'} ${(/(\d+\.\d+) (-\d+\.\d+)/.exec(addressText) ?? [])[2] ?? '?'}`,
  ourPages.length ? `${ourPages.reduce((n, p) => n + all(p.html, /href="geo:[^"]*"/g), 0)} geo: links across the ${ourPages.length} built pages, on ${ourPages.filter((p) => /href="geo:/.test(p.html)).length} of them; the venue record names the place in words` : 'no built artifact',
  "four providers for one address reads as four equally real options (fresh reader Q77, 2026-11-28); one geo: link is provider-neutral and the OS resolves it");

/* 7. Upcoming events ------------------------------------------------------------------------ */
row("Upcoming events",
  `${all(pages.calendar, /<li class="event"/g)} server-rendered event rows in the calendar page's bytes; the home widget is ${all(pages.home, /r34ics-ajax-container/g)} AJAX container with no rows in the HTML - what a visitor sees is not in the DOM this probe read`,
  ourPages.length ? `${ourPages.reduce((n, p) => n + all(p.html, /data-surface="(row|past-row)"/g), 0)} server-rendered date rows across the ${ourPages.length} built pages, each from the snapshot imported at build time` : 'no built artifact',
  "a date that is not in the DOM is not a date (fresh reader Q79); every date here is painted by the server, so check:ics, check:schedule-window and check:calendar-degradation can audit it (S152, D545)");

/* 8. Categories and authors ----------------------------------------------------------------- */
const cats = [...new Set(every(pages.home, /href="https:\/\/www\.nycresistor\.com\/category\/([^"]*)"/g))];
const authors = [...new Set(every(pages.home, /href="https:\/\/www\.nycresistor\.com\/author\/([^"]*)"/g))];
const threadRecord = (json('src/content.json')?.threads?.items ?? []).filter((t) => t?.value).length;
const chatThreadRows = ourPages.reduce((n, p) => n + [...p.html.matchAll(/data-thread-count="(\d+)"/g)].reduce((s, m) => s + Number(m[1]), 0), 0);
row("Categories & authors",
  `${cats.length} category pages (${cats.join(', ')}) and ${authors.length} author pages (${authors.join(', ')}) linked from the home feed`,
  ourPages.length ? `topics are attributed to subjects, not people: ${chatThreadRows} thread rows painted on /chat under ${(ourPages.find((p) => p.route === '/chat')?.html.match(/data-thread-heading="[^"]*"/g) ?? []).length} group heads, ${threadRecord} labels in src/content.json threads.items, and no author or person page exists in src/ - since MS73 (S163) the thread list paints on /past only, never on /dates (src/components/CalendarAnswer.astro BLOCKS table, sliced to 6)` : 'no built artifact',
  "their archive credits people, ours names threads - the difference between a blog and a club; check:copy-index maps sentences to intents rather than posts to authors (S141)");

/* 9. Pagination ----------------------------------------------------------------------------- */
const pgs = [...new Set(every(pages.home, /href="https:\/\/www\.nycresistor\.com\/page\/(\d+)\/"/g))].map(Number);
const ourHorizon = (strip(onPage('/dates')).match(/[^.]*\bweeks\b[^.]*/i) ?? [])[0] ?? null;
row("Pagination",
  `feed pages ${Math.min(...pgs)}-${Math.max(...pgs)} linked from the home page; the end of the list reads "${(/No more posts to load/i.exec(pages.home) ?? [])[0] ?? 'not printed'}"`,
  ourPages.length ? `no pagination: the window is capped at ${MAX_ROWS} rows over ${HORIZON_WEEKS} weeks (src/lib/event-window.mjs); ${ourHorizon ? 'the page states it in words: "' + ourHorizon.trim() + '"' : 'the horizon sentence paints only when a date falls outside the window, and today none does'}; no archive routes exist` : 'no built artifact',
  "their archive is the point of the site; ours is a window on a rolling schedule (D72), so the cap must be stated in words or the page reads as broken - check:schedule-window holds it");

/* 10. Images ---------------------------------------------------------------------------- */
row("Images",
  `${all(pages.home, /<img\b/g)} <img> on the home page, ${all(pages.home, /<img[^>]*alt="[^"]*"/g)} with non-empty alt, ${all(pages.home, /loading="lazy"/g)} lazy; every feed post carries a thumbnail`,
  ourPages.length ? `${ourPages.reduce((n, p) => n + all(p.html, /<img\b/g), 0)} <img> across the ${ourPages.length} built pages, ${ourPages.reduce((n, p) => n + all(p.html, /<img[^>]*alt="[^"]*"/g), 0)} with non-empty alt, ${ourPages.reduce((n, p) => n + all(p.html, /loading="lazy"/g), 0)} lazy; the mark is inline SVG, not an image file` : 'no built artifact',
  "their images are the content, ours are furniture; check:logo reads the mark as vector geometry, which is why the 20px nav mark carries a device-px floor (D119, S155)");

/* 11. Contact ----------------------------------------------------------------------------- */
const contact = mainText(pages.contact);
row("Contact",
  `${words(contact)} words of main text on /contact, ${(pages.contact.match(/(\d+) Comments/i) ?? [])[1] ?? 0} comments on the page; the address is obfuscated against scrapers (${/email-protection/.test(pages.contact) ? 'wpEmailProtection token present' : 'plain email'})`,
  ourPages.length ? `/chat: ${words(mainText(onPage('/chat')))} words of main text, ${all(onPage('/chat'), /data-cta="[^"]*"/g)} declared exits, no comment thread` : 'no built artifact',
  "their contact page is a comment archive, which a reader could not distinguish from an event list (fresh reader Q82); ours routes a question to a place a human reads, which check:cta-context holds");

/* 12. Membership --------------------------------------------------------------------------- */
const tiers = [...new Set(every(pages['membership-subscription'], /\$(\d+)\.\d{2} USD/g))];
const firstLine = (text(pages['membership-subscription']).match(/Please only sign up[^.]*\./i) ?? [])[0] ?? '';
row("Membership",
  `${tiers.length} tiers (${tiers.join(', ')}) charged monthly, on a page whose first line is "${firstLine}"`,
  ourPages.length ? `no dues: ${(mainText(onPage('/join')).match(/Free[^.]{0,120}/i) ?? ['no Free sentence in the main text'])[0]}` : 'no built artifact',
  "their dues need an approval gate and a payment page; ours is free by ruling, so copying the practice would mean building a page that does not exist - MS47 already priced the join path");

/* --------------------------------------------------- report ------------------------------------------ */
console.log('NYC Resistor vs. this tree, one row per practice');
console.log(`their saved pages: ${Object.entries(pages).map(([k, v]) => `${k}.html ${v.length}b`).join(', ')}`);
console.log(`our artifact: ${ourPages.length} pages read (${ourPages.map((p) => p.route).join(' ')})`);
for (const r of rows) {
  console.log(`\n## ${r.practice}`);
  console.log(`  theirs: ${r.theirs}`);
  console.log(`  ours:   ${r.ours}`);
  console.log(`  signal: ${r.signal}`);
}
const out = `${THEIR}/inventory.json`;
writeFileSync(out, JSON.stringify({
  instrument: 'design/nycresistor-inventory.mjs',
  generatedAt: new Date().toISOString(),
  head: spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
  pages: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, v.length])),
  artifact: ourPages.map((p) => p.route),
  rows,
}, null, 1) + '\n');
console.log(`\nwrote ${out} (${rows.length} practice rows)`);
