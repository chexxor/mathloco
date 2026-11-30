#!/usr/bin/env node
/**
 * check:rsvp-preference — the remembered platform reorders the cluster in a real browser.
 *
 *   npm run check:rsvp-preference              # dist/client, route /dates (the only one with clusters since D306; the route moved under D373)
 *   npm run check:rsvp-preference:selftest     # plant each defect, require each to FAIL (D118)
 *   node scripts/check-rsvp-preference.mjs --dist dist/client --routes /dates
 *
 * Why this gate exists on top of `check:rsvp-page` (S022, D281). The page gate proves the bytes Astro
 * builds: every printed date carries a cluster, the cluster sits inside an island, the shipped chunk
 * mentions `localStorage` and carries `PREF_KEY`. Those are all necessary and none is sufficient. A chunk
 * can carry the key in a string constant and never read it; an island can have a `client` directive and
 * still never hydrate because the cluster sits 2,280px below a 682px viewport (`client:visible` hydrates on
 * intersection @measured 2026-11-11, Linux native, Firefox 159.0); a reorder can quietly become a filter
 * and still contain the right key. Only a browser answers those.
 *
 * This is the browser half of the rule and it is deliberately NOT in `npm run verify`: the runner has no
 * Firefox (D123). It runs in `npm run verify:browser` beside check:render:dist, check:logo, check:space and
 * check:ground, over loopback HTTP rather than `file://`, because Firefox refuses `import()`/`fetch()` from
 * a file:// document, so an island on a file:// page never hydrates
 * @measured 2026-11-11 by `node design/grill/probe-import.mjs`.
 *
 * Three seeds, one Firefox spawn each, per route:
 *   1. nothing stored  -> the order a first-time visitor sees is exactly the canonical order the resolver
 *      produced at build time, which is what a crawler, a JavaScript-off visitor and the page gate see;
 *   2. a stored platform -> that platform is first in every cluster that offers it, and every cluster is
 *      still a permutation of the same platforms (a reorder that drops one is a filter, D281);
 *   3. a stored value nobody recognises -> the canonical order survives. An old or hand-typed value must
 *      not scramble the row.
 * Then a real click on a real anchor: it must write the key and reorder every cluster on the page,
 * including the row that was not clicked - a "preference" that applies only to the row you touched is not
 * a preference.
 *
 * What the one-link standing row can and cannot show (D342, 2026-11-15). Since the exit band already paints
 *  the Meetup group page and the Discord invite on every page, the standing cluster the island reorders holds
 *  ONE anchor today. A reorder of one item is the identity, so "the island reorders" and "the island does
 *  nothing" produce the same order, and "the reorder is a filter" removes the only anchor so the probe then
 *  reports no link to click rather than a verdict. The two observable halves of the rule stay asserted, and the
 *  gate says so rather than pretending: the island still offers every destination the resolver names (a
 *  permutation that repeats or drops one changes the count and fails), and the island ADOPTS the platform it
 *  remembers — `data-rsvp-preferred` moves for a seed, a dispatched event and a real click even where the
 *  order cannot. What is no longer demonstrable on this artifact is a reorder that shuffles the wrong entries
 *  or silently drops one; it un-parks the day a page paints a standing row of two or more platforms, which is
 *  the day a page paints a standing row of two or more platforms. R1 (the operator's rulings letter of
 *  2026-11-16, D358) is what makes that half CONDITIONAL rather than deleted: the order-equality and the
 *  never-a-filter assertions are guarded on the cluster offering >= 2 platforms and print a note naming the
 *  reason when skipped, so a future two-platform standing row re-activates them with no code change — and
 *  the letter forbids the alternative that would buy the coverage back: "Do not add URLs to a page for a gate."
 *
 * What it does NOT do: reach the network. The only network here is 127.0.0.1.
 */
import { existsSync, readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { EVENT_PAGES, PLATFORMS, PREF_KEY, EXIT_BAND_PLATFORMS, signUpPaths, splitPaths, preferredFirst } from '../src/lib/rsvp.mjs';
import { pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};

/** Read a committed JSON input, or report why it cannot be read. A gate that stack-traces on a malformed
 *  snapshot tells the next session nothing (the rule the gate skeleton enforces for every read). */
const readJson = (path) => {
  try {
    return { ok: true, data: JSON.parse(readFileSync(path, 'utf8')) };
  } catch (e) {
    return { ok: false, why: `${path} cannot be read as JSON: ${e.message}` };
  }
};

const DIST = resolve(argOne('--dist', 'dist/client'));
// Since D306 the homepage prints no date and carries no cluster, so the rule's only surface is the page of
// record — `/dates` since D373 moved the route; a route with no cluster would make every seed vacuous rather
// than prove anything.
const ROUTES = (argOne('--routes', '/dates')).split(',').filter(Boolean);
const SCRATCH = resolve('.design', 'tmp-rsvp-preference');
/** Astro writes a route as <route>/index.html; the homepage is index.html itself. `join('/schedule',
 * 'index.html')` is absolute, so it must be stripped before joining onto the dist directory - a trap
 * that made this gate report "no built page for /schedule" on an artifact that plainly had one
 * @measured 2026-11-11 by `node scripts/check-rsvp-preference.mjs --routes /schedule`. */
const pageRel = (route) => (route === '/' ? 'index.html' : `${route.replace(/^\/+/, '').replace(/\/+$/, '')}/index.html`);
/** Where this artifact actually keeps a route's bytes. Since ADR-0012 `/` and `/dates` are server-rendered,
 *  `pageRel` alone finds nothing for them and the gate reported "no dist/client/index.html" on an artifact
 *  that plainly serves the page (@measured 2026-11-30). pageFile() is the one resolver; pageRel stays only
 *  for naming a file INSIDE a fixture copy, where fixtureArtifact() has written every served page at its
 *  conventional path. */
const pageOf = (route, distDir = DIST) => pageFile(route, distDir);
const SERVE = resolve('design/grill/serve-measure.mjs');
const PROBE = resolve('design/grill/rsvp-preference-measure.js');

/** The seed that stands for "a visitor who keeps signing up on the platform the resolver puts last".
 *  Facebook is deliberately the LAST canonical platform: a seed that is already first would prove nothing. */
const PREF_SEED = 'Facebook';
/** A value that is not a platform. It must not scramble anything (D281). */
const UNKNOWN_SEED = 'Myspace';

/* ------------------------------------------------------------------ the artifact side (no browser) */

const CLUSTER_RE = /<div[^>]*data-rsvp-cluster[\s\S]*?<\/div>/g;
/** The exit band's platform order, read off the built page: the band is the one place every club-wide exit
 *  lives (MS47, S125), so "the server paints the platforms in the canonical order" is testable there even when
 *  the standing row owns none of them. `EXIT_BAND_PLATFORMS` is the same list `check:rsvp-page` rule 6c
 *  checks for presence; this gate checks the ORDER, because order is what D281's promise is about. */
const bandOrderIn = (html) => {
  const band = html.slice(html.indexOf('<footer'));
  return [...band.matchAll(/data-rsvp-platform="([^"]*)"/g)].map((m) => m[1]);
};
const attrsOf = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g)) out[m[1]] = m[2] ?? '';
  return out;
};

/** The clusters a page paints, with the canonical order the resolver says they should have.
 *  Since D342 (round-4 D-B) a cluster is the page's ONE standing row, so its canonical list is `splitPaths()`'
 *  **standing** subset — every platform the resolver offers for that date that is not the row's own primary AND
 *  whose URL the exit band does not already paint. On the club's own calendar that is the Facebook group ALONE
 *  @measured 2026-11-15 by `npm run check:rsvp-preference` ("/schedule: 1 cluster(s) — none: Facebook  ;  Facebook: Facebook  ;  Myspace: Facebook"), because the band already paints the Meetup group page and the Discord invite on every page and `exitBandUrls()` drops them from the row. Asking a one-link cluster to permute a three-link list is
 *  the same defect class the gate exists to name, one level up: it would report every clean page as broken.
 *  `canonical` stays destination objects (what `orderByPreference` takes); `platforms` is the same list
 *  flattened to names, which is what the painted `data-rsvp-platform` attributes are compared against.
 *  Keeping both is deliberate: passing the flat names to `orderByPreference` silently returns the input
 *  unchanged, because it looks for `d.platform` @measured 2026-11-12 by `node scripts/check-rsvp-preference.mjs`. */
const clustersIn = (html, meetupEvents, urls, discordEvents) =>
  [...html.matchAll(CLUSTER_RE)].map((m) => {
    const open = m[0].slice(0, m[0].indexOf('>') + 1);
    const attrs = attrsOf(open);
    const painted = [...m[0].matchAll(/<a[^>]*data-rsvp-platform="([^"]*)"/g)].map((x) => x[1]);
    const hour = attrs['data-rsvp-hour'];
    const canonical = splitPaths(
      signUpPaths({ date: attrs['data-rsvp-date'], time: hour && hour !== 'unsettled' ? hour : null },
        meetupEvents, urls, discordEvents),
      urls,
    ).standing;
    return {
      date: attrs['data-rsvp-date'] || '(no date)',
      attrs,
      painted,
      canonical,
      platforms: canonical.map((d) => d.platform),
    };
  });

/* ------------------------------------------------------------------ the browser side */

/** One probe: one Firefox spawn, one fresh profile, one seed written before any island hydrates. */
const runProbe = (distDir, route, seed) => {
  const prelude = `window.__RSVP_PREF_KEY=${JSON.stringify(PREF_KEY)};`
    + (seed ? `try{localStorage.setItem(${JSON.stringify(PREF_KEY)},${JSON.stringify(seed)});}catch(e){window.__SEED_ERROR=e.message;}` : '');
  const preludeFile = join(SCRATCH, `prelude-${String(seed ?? 'none')}.js`);
  try { writeFileSync(preludeFile, prelude); } catch (e) {
    return { done: false, error: `cannot write the probe prelude into ${SCRATCH}: ${e.message}` };
  }
  const r = spawnSync('node', [SERVE, distDir, route, PROBE, '1240', '1400', '--prelude', preludeFile], {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, PAGE_MEASURE_ATTEMPTS: '2' },
  });
  if (r.status !== 0) {
    return { done: false, error: `the probe exited ${r.status}: ${(r.stderr || '').trim().split('\n').slice(-3).join(' | ')}` };
  }
  const out = (r.stdout || '').trim();
  if (!out.startsWith('{')) return { done: false, error: `the probe posted no JSON: ${out.slice(0, 400) || '(empty)'}` };
  try {
    return JSON.parse(out.slice(0, out.lastIndexOf('}') + 1));
  } catch (e) {
    return { done: false, error: `the probe's report is not parseable (${e.message})` };
  }
};

/** How the gate describes a probe's seed in a failure message. */
const seedLabel = (seed) => {
  if (seed === null) return 'no stored preference';
  if (seed === PREF_SEED) return `a stored preference (${PREF_SEED})`;
  return `a stored value nobody recognises (${UNKNOWN_SEED})`;
};

/**
 * One page's findings. Pure: it takes the probe's JSON and the clusters the artifact paints and touches
 * nothing on disk, which is what lets the selftest run it against a mutated copy of dist with no
 * special casing.
 */
const verdict = (probe, clusters, pageName, seed, band = []) => {
  const fails = [];
  const say = (s) => fails.push(s);
  /** The order a cluster must read for this probe's seed. `preferredFirst` already returns platform names,
   *  not destination objects (src/lib/rsvp.mjs), so there is nothing to map again. */
  const wantFor = (c, preferred) => preferredFirst(c.canonical, preferred).join(', ');

  if (!probe.done || probe.error) {
    say(`${pageName}: the browser probe never reported (${probe.error || 'no report'}), so the reorder is unverified`);
    return fails;
  }

  // 0. the band's order. MS47 put every club-wide exit in the footer band, so the band is where the platform
  //    order now lives; a band that paints Facebook before Meetup is a page disagreeing with the resolver,
  //    which is the same defect rule 2 prices for the standing row.
  if (band.length && band.join(', ') !== EXIT_BAND_PLATFORMS.join(', ')) {
    say(`${pageName}: the exit band paints ${band.join(', ')} but EXIT_BAND_PLATFORMS (src/lib/rsvp.mjs) says ${EXIT_BAND_PLATFORMS.join(', ')} - the order a visitor sees is not the order the club declared (D281, D349)`);
  }
  if (probe.errors?.length) {
    for (const e of probe.errors) say(`${pageName}: ${e}`);
    return fails;
  }
  if (!clusters.length) {
    say(`${pageName}: no sign-up cluster in the artifact - there is nothing for an island to reorder (npm run build)`);
    return fails;
  }

  // 1. hydration. `client:visible` fires on intersection; the homepage cluster is at y~2280, so the probe
  //    scrolls it in. A cluster that never hydrates is a cluster whose island never ran.
  const notHydrated = clusters.filter((c) => !probe.hydration?.some((h) => h.date === c.date && h.ok));
  if (notHydrated.length) {
    say(`${pageName}: the sign-up island for ${notHydrated.map((c) => c.date).join(', ')} never hydrated in the browser, so a remembered platform never reaches it (check the island's client directive and the chunk it ships)`);
  }

  // 2. the server-painted order is the canonical order, and it is a permutation of the resolver's list.
  for (const c of clusters) {
    const where = `${pageName} cluster for ${c.date}`;
    if (c.painted.join(', ') !== c.platforms.join(', ')) {
      say(`${where} is painted in the order ${c.painted.join(', ')} but splitPaths().standing says ${c.platforms.join(', ')} - the component is no longer ordering from the resolver`);
    }
    if (!c.platforms.length && !band.length) {
      /* D280's "a declared platform must reach a visitor somewhere on the page" is satisfied here by the exit
         band, which MS47 (S125, D508) made the home of every club-wide exit; `splitPaths` then dedups the row
         down to nothing @measured 2026-11-28 by `npm run check:rsvp-preference` ("/dates: 1 cluster(s) - none:").
         A standing row with no exit is therefore the designed state, and this rule fires only when BOTH the row
         and the band are empty — a page that prints a sign-up row and offers no way in at all. */
      say(`${where} offers no platform and the exit band paints none either - the resolver's destinations for that date are empty while the row is printed: check src/config.json (D280, D349)`);
    }
      for (const [phase, list] of [['after load', probe.orderAfterSeed], ['after another row is clicked', probe.orderAfterEvent], ['after this row is clicked', probe.orderAfterClick]]) {
      const h = (list || []).find((x) => x.date === c.date);
      if (!h) continue;
      // R1 (the operator's rulings letter of 2026-11-16, D358): the two assertions that need a ROW TO
      // PERMUTE — "a preference is a reorder, never a filter" (the platform-count check below) and
      // "the reorder shuffles the right entries" (the order-equality checks in rules 3 and 4) — are
      // CONDITIONAL on this cluster offering at least two platforms, and are SKIPPED WITH A PRINTED NOTE
      // rather than deleted, so a future two-platform standing row re-activates them with no code change.
      // On the club's own calendar the standing row offers ONE platform (D342: the exit band already paints
      // Meetup and Discord), and a reorder of one item is the identity, so a clean page and a broken one
      // print the same order. The letter forbids the other exit: "Do not add URLs to a page for a gate."
      // What stays UNCONDITIONAL at one platform, because it is still decidable there: the platform COUNT
      // a reorder paints against the resolver's (`h.order.length !== c.platforms.length` — a reorder that
      // repeats an entry changes the count, and that is the defect the selftest plants), the resolver's
      // own count, the server-painted order, hydration, and that the island ADOPTS the platform it was
      // sent (`data-rsvp-preferred`).
      const permutible = c.platforms.length >= 2;
      const missing = c.platforms.filter((p) => !h.order.includes(p));
      if (missing.length && permutible) {
        say(`${where} lost ${missing.join(', ')} ${phase} (${h.order.join(', ')}) - a preference is a reorder, never a filter (D281); every platform the club declares stays on every date`);
      }
      if (h.order.length !== c.platforms.length) {
        say(`${where} paints ${h.order.length} links ${phase} but the resolver offers ${c.platforms.length}`);
      }
    }
  }

  // 3. this probe's seed, checked against the order the resolver plus the stored platform predict. The
  //    three seed cases are three separate probes, so verdict is called once per seed; checking all three
  //    labels against one probe's snapshot is how the gate reported 42 failures on a page that was right
  //    @measured 2026-11-12.
  const label = seedLabel(seed);
  for (const c of clusters) {
    const where = `${pageName} cluster for ${c.date}`;
    const h = (probe.orderAfterSeed || []).find((x) => x.date === c.date);
    if (!h) { say(`${pageName}: the probe saw no cluster for ${c.date} in the ${label} case`); continue; }
    const want = wantFor(c, seed);
    if (c.platforms.length >= 2 && h.order.join(', ') !== want) {
      say(`${where}: with ${label}, the cluster reads ${h.order.join(', ')} - it should read ${want} (the island reads ${PREF_KEY} and reorders with orderByPreference())`);
    }
    /* MS47 (S125, D508) re-derives this expectation. It used to read `seed && c.platforms.includes(seed) ? seed : null`,
       which assumed the standing row always offered the remembered platform; MS47 moved every club-wide exit into
       the band, so the row now offers none @measured 2026-11-28 by `npm run check:rsvp-preference` (the control
       failed with "data-rsvp-preferred is Facebook but should be unset" on a page whose only defect was the row
       being empty). What the assertion can still price at zero anchors is the half that does not need an anchor:
       the island READS the key and adopts the value ONLY when it names a platform the club declares (the same
       guard `readPreference()` applies in SignUpLinksCluster.svelte), and an unrecognised value changes nothing.
       The order half stays guarded on `c.platforms.length >= 2` above. */
    const wantPreferred = seed && Object.values(PLATFORMS).includes(seed) ? seed : null;
    if ((h.preferred ?? null) !== wantPreferred) {
      say(`${where}: with ${label}, data-rsvp-preferred is ${h.preferred ?? 'unset'} but should be ${wantPreferred ?? 'unset'}`);
    }
  }

  // 4. the window event is the whole cross-row mechanism: the platform one row chose must reach the others,
  //    both through the event alone and through a real click on another row.
  //    A page that paints only ONE cluster cannot show the cross-row half of that promise - there is no
  //    second row to hear the event - so the gate checks the half the artifact CAN show: the event is
  //    dispatched and the islands that hear it reorder. Without that, `listen to the wrong event name` is a
  //    defect no planting can be caught on a one-date page, which is exactly what today's artifact is (the
  //    club's calendar has one upcoming date) @measured 2026-11-12 by
  //    `npm run check:rsvp-preference:selftest`, which reported "the cross-row event name is broken - NOT
  //    caught (gate silent)". The blind spot is named out loud rather than left as a silent `continue`.
  //    The platform asserted is the one the probe SENT (probe.dispatch / probe.clicked.platform), not the one
  //    the islands report back: an island listening to the wrong event name still shows its own seeded
  //    `data-rsvp-preferred`, so comparing orders to each other would read as self-consistent
  //    @measured 2026-11-12 by `npm run check:rsvp-preference:selftest`.
  //    And since D342 the order is not the whole evidence: on a one-platform standing row every reorder is the
  //    identity, so the assertion that still prices the event is that the island ADOPTS the platform it was
  //    sent. `SignUpLinksCluster.svelte`'s `onPick` writes `preferred = detail` whatever the row offers, so an
  //    island still reporting its seeded value never heard the event. Checked against the platform the probe
  //    SENT, per phase @measured 2026-11-15 by `npm run check:rsvp-preference:selftest`: with only the order
  //    compared, `the cross-row event name is broken` read "NOT caught (gate silent)".
  for (const [phaseName, list, expected] of [
    ['the synthetic event', probe.orderAfterEvent, probe.dispatch],
    ['a real click', probe.orderAfterClick, probe.clicked?.platform],
  ]) {
    if (!list || !expected) continue;
    for (const c of clusters) {
      const where = `${pageName} cluster for ${c.date}`;
      const h = list.find((x) => x.date === c.date);
      if (!h) continue;
      const want = wantFor(c, expected);
      if (c.platforms.length >= 2 && h.order.join(', ') !== want) {
        say(`${where} did not take the platform chosen ${phaseName} (${h.order.join(', ')}); the window event 'rsvp-platform' is not reaching every island (want ${want}, from ${expected})`);
      }
      if ((h.preferred ?? null) !== expected) {
        say(`${where} kept ${h.preferred ?? 'no preference'} after the ${phaseName} chose ${expected}; the island that hears 'rsvp-platform' adopts it (the window event 'rsvp-platform' is not reaching every island)`);
      }
    }
  }
  if (clusters.length < 2 && seed === null) {
    console.log(`  note: ${pageName} paints one cluster, so "the platform one row chose reaches the OTHER rows" has no second row to test. The event itself is still exercised: the probe dispatches it and the island that hears it must reorder (checked above). The club's calendar holds one upcoming date @measured 2026-11-12 by npm run events:harvest, so this is the honest state of the artifact, not a gap in the gate; the planting that breaks the event name is still caught.`);
  }
  // R1 (D358): the two order assertions are conditional on a cluster offering >= 2 platforms, and a run
  // that skipped them says so, with the reason, rather than reading as coverage. The letter's standing row
  // is one platform today; the day the club paints a standing exit the band does not already paint, the
  // same code re-activates them and this note stops printing.
  const degenerate = clusters.filter((c) => c.platforms.length < 2);
  if (degenerate.length && seed === null) {
    console.log(`  note: ${pageName} cluster(s) for ${degenerate.map((c) => c.date).join(', ')} offer ${Math.max(...degenerate.map((c) => c.platforms.length))} platform(s), so "the reorder never reorders the wrong entries" and "a reorder is never a filter" are SKIPPED here — a reorder of ${degenerate.map((c) => c.platforms.length).join('/')} item(s) is the identity, and the two states print the same order. They are conditional, not deleted (D358, R1): a standing row of two or more platforms re-activates them with no code change. What IS still checked at one platform: the cluster still offers every destination the resolver names (count checked against the resolver), the server-painted order equals splitPaths().standing, the island hydrates, and it ADOPTS the platform the seed, the dispatched event or a real click sent it.`);
  }

  // 5. the click itself: it must write the key, and the island you clicked must reorder.
  // MS47 (S125, D508) emptied the standing row: `EXIT_BAND_PLATFORMS` now names all three club-wide exits,
  // `splitPaths` dedups out of the row whatever the band paints, and no date has a per-platform page yet
  // (MS42 / docs/spec/event-data-handoff.md), so the shipped cluster paints ZERO anchors @measured 2026-11-28
  // by `npm run check:rsvp-preference` ("/dates: 1 cluster(s) - none: ; Facebook: ; Myspace:"). There is no
  // anchor to click, so the write half of D281 has no surface on this artifact. This is guarded the same way
  // R1/D358 guards the two order assertions: CONDITIONAL, printed with its reason, never deleted. The trigger
  // that re-activates it is the day `splitPaths(...).standing` is non-empty for a printed date; the planting
  // that prices it then seeds that anchor in the selftest copy.
  const paintedAnchors = clusters.reduce((n, c) => n + c.painted.length, 0);
  if (probe.clicked) {
    if (probe.storedAfterClick !== probe.clicked.platform) {
      say(`${pageName}: clicking the ${probe.clicked.platform} link stored ${probe.storedAfterClick ?? 'nothing'} in ${PREF_KEY} - the click is the signal the whole design rests on (D281), and it is not being stored`);
    }
    const clickedDate = probe.clicked.date || (probe.orderAfterClick || [])[0]?.date;
    const clickedCluster = clusters.find((c) => c.date === clickedDate);
    if (clickedCluster) {
      const h = (probe.orderAfterClick || []).find((x) => x.date === clickedCluster.date);
      const want = wantFor(clickedCluster, probe.clicked.platform);
      if (h && h.order.join(', ') !== want) {
        say(`${pageName} cluster for ${clickedCluster.date}: the island whose link was clicked reads ${h.order.join(', ')} after its own click; it should read ${want}`);
      }
    }
  } else if (paintedAnchors) {
    say(`${pageName}: the probe found no anchor to click in a cluster that paints ${paintedAnchors} anchor(s), so the click path that records a preference is untested`);
  } else if (seed === null) {
    console.log(`  note: ${pageName}'s standing cluster paints no platform anchor at all (MS47, S125/D508: the exit band owns Meetup, Discord and Facebook, and no printed date has its own platform page yet), so the click that writes ${PREF_KEY} has nothing to click here. The rule is conditional, not deleted (D358): it re-activates the day splitPaths(...).standing is non-empty for a printed date. What this artifact DOES still prove at zero anchors: the island hydrates, it paints the resolver's standing list (empty) in the order the resolver gives it, and it ADOPTS the platform a seed or a dispatched event sends it.`);
  }

  return fails;
};

/* ------------------------------------------------------------------ run one page */

const runPage = (distDir, route, meetupEvents, urls, discordEvents) => {
  const file = pageOf(route, distDir);
  if (!file) return { name: route, clusters: [], fails: [`no built page for ${route} under ${distDir} and no fresh render snapshot in .design/rendered (npm run build, then npm run render:snapshot)`], summaries: [] };
  const clusters = clustersIn(readFileSync(file, 'utf8'), meetupEvents, urls, discordEvents);
  const band = bandOrderIn(readFileSync(file, 'utf8'));
  const fails = [];
  const summaries = [];
  for (const seed of [null, PREF_SEED, UNKNOWN_SEED]) {
    const probe = runProbe(distDir, route, seed);
    fails.push(...verdict(probe, clusters, route, seed, band));
    summaries.push(`${seed ?? 'none'}: ${(probe.orderAfterSeed || []).map((c) => c.order.join('/')).join(' | ')}`);
  }
  return { name: route, clusters, fails, summaries };
};

/* ------------------------------------------------------------------ the selftest */

/** Every defect class this gate must be able to name, planted into a copy of the real dist. */
const homeOfRoute = (route) => readFileSync(pageOf(route), 'utf8');

const plantings = (home, pageFile, chunkName, chunk) => {
  const islandMatch = home.match(/<astro-island[^>]*SignUpLinksCluster[^>]*>/);
  if (!islandMatch) return [];
  const island = islandMatch[0];
  /** The island's write of the remembered platform, found by shape rather than by the minifier's letters: the
   *  built chunk spells it `p(V,`data-rsvp-preferred`,l(I)??void 0)` today, and a hardcoded copy of that line
   *  stops matching the day esbuild renames `p` or `V` — the selftest would then report "the mutation changed
   *  nothing" and the class would go untested. */
  const prefAttrMatch = chunk.match(/,[\w$]+\([\w$]+,`data-rsvp-preferred`,[^;{}]*\)/);

  /** MS47 (S125, D508): the standing cluster paints no platform anchor, so the two plantings that anchored on
   *  its anchors rotted - the selftest's own "the mutation changed nothing" class. The page's platform ORDER
   *  now lives in the exit band, which every emitted page paints (rule 0 below), so the plantings move there:
   *  a band that paints the platforms in an order the resolver does not declare, and a band that paints a name
   *  the club never declared, are the same defect class the standing row used to show, one tier up.
   *  @measured 2026-11-28 by `grep -o 'data-rsvp-platform="[^"]*"' dist/client/dates/index.html`: Meetup, Discord, Facebook, in the band, on every route this gate walks. */
  const bandStart = home.indexOf('<footer');
  const swapBandOrder = () => {
    if (bandStart < 0) return home;
    const band = home.slice(bandStart);
    const swapped = band
      .replace('data-rsvp-platform="Meetup"', 'data-rsvp-platform="__SWAP__"')
      .replace('data-rsvp-platform="Discord"', 'data-rsvp-platform="Meetup"')
      .replace('data-rsvp-platform="__SWAP__"', 'data-rsvp-platform="Discord"');
    if (swapped === band) return home;
    return home.slice(0, bandStart) + swapped;
  };
  const bandPaintsAnUndeclaredName = () => {
    if (bandStart < 0) return home;
    const band = home.slice(bandStart).replace('data-rsvp-platform="Facebook"', 'data-rsvp-platform="Myspace"');
    if (band === home.slice(bandStart)) return home;
    return home.slice(0, bandStart) + band;
  };
  const chunkKey = chunkName.replace(/^\//, '');

  return [
    {
      name: 'an island with no client directive',
      files: { [pageFile]: home.replace(island, island.replace(/ client="visible"/, '')) },
      want: 'never hydrated',
    },
    {
      name: 'the shipped chunk reads a different preference key',
      files: { [chunkKey]: chunk.replace(`\`${PREF_KEY}\``, '`old-matheapolis-rsvp`') },
      // The order message this planting used to aim at ("it should read") cannot fire on a one-anchor standing
      // row: moving one item is the identity. The seed is still observable, in the attribute.
      want: 'with a stored preference (Facebook), data-rsvp-preferred is unset',
    },
    {
      /** Replaces the old 'the chunk carries the key but never reorders' planting, which reported "NOT caught
       *  (gate silent)" on the artifact as shipped @measured 2026-11-15 by
       *  `npm run check:rsvp-preference:selftest`: the standing row offers ONE platform, so `orderByPreference`
       *  returning its input is byte-identical to returning a permutation. The class that IS still priceable on
       *  this page is the other half of the same rule — the island reads the key, adopts the platform, and never
       *  paints it — which is what a visitor's preference is for, and what rule 3 asserts. */
      name: 'the island never paints the platform it remembered',
      // The leading comma is part of the match on purpose: the attribute write is the LAST call in the island's
      // attribute block, so deleting only the call leaves `void 0,)}` behind, the chunk fails to import, the
      // island never hydrates, and the selftest names the wrong defect @measured 2026-11-15 by
      // `node --check` on the mutated chunk.
      files: { [chunkKey]: prefAttrMatch ? chunk.replace(prefAttrMatch[0], '') : chunk },
      want: 'data-rsvp-preferred is unset',
    },
    {
      /** The two reorder-permutation classes ("a preference is a reorder, never a filter", "the reorder moves
       *  the right entry") cannot be planted while the standing row paints zero anchors: with nothing in
       *  `destinations`, every permutation of it is the empty list. They are NOT deleted - `verdict()` still
       *  asserts them, guarded on `c.platforms.length >= 2` (R1/D358) - and this file prints them as a named
       *  CONDITIONAL at the end of the run, with the trigger that re-activates them, so the next session can
       *  see the hole instead of guessing at it. What IS plantable at zero anchors is the order the server
       *  paints, which MS47 moved into the band: two plantings below.
       *  @measured 2026-11-28 by `npm run check:rsvp-preference` ("/dates: 1 cluster(s) - none: ; Facebook: ; Myspace:"). */
      name: 'the exit band paints the platforms in an order the resolver does not declare',
      files: { [pageFile]: swapBandOrder() },
      want: 'but EXIT_BAND_PLATFORMS',
    },
    {
      name: 'the exit band paints a platform name the club never declared',
      files: { [pageFile]: bandPaintsAnUndeclaredName() },
      want: 'but EXIT_BAND_PLATFORMS',
    },
    {
      /* Every occurrence, not the first one. `String.prototype.replace` with a string pattern hits ONE
       * match, and the chunk's first `` `rsvp-platform` `` is the dispatch inside the click handler, not
       * the `addEventListener` - so the planting left the listener alive, the probe's own synthetic event
       * was heard, and the gate reported "not caught" for a defect that was never planted
       * @measured 2026-11-12 by `npm run check:rsvp-preference:selftest`.
       * Note the preference key `matheapolis-rsvp-platform` does NOT match: the character before
       * `rsvp-platform` there is a hyphen, not a backtick. */
      name: 'the cross-row event name is broken',
      files: { [chunkKey]: chunk.replace(/`rsvp-platform`/g, '`rsvp-platform-dead`') },
      want: "window event 'rsvp-platform' is not reaching every island",
    },
  ];
};

const inputs = {
  config: readJson(resolve('src/config.json')),
};
for (const r of Object.values(inputs)) {
  if (!r.ok) { console.error(`check:rsvp-preference: ${r.why}`); process.exit(1); }
}
if (!existsSync(DIST) || !pageOf('/')) {
  console.error(`check:rsvp-preference: no page for / in ${DIST} and no fresh render snapshot in .design/rendered - run npm run build (or npm run verify) first.`);
  process.exit(1);
}
if (!existsSync(SERVE) || !existsSync(PROBE)) {
  console.error(`check:rsvp-preference: the probe harness is missing (${SERVE} or ${PROBE}).`);
  process.exit(1);
}
rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });

// MS42 (S092, D471): the per-date page lists are the resolver's own `EVENT_PAGES`, not two snapshots this repo
// scraped for itself. The probe therefore re-derives the order from exactly the list the build had, and the day
// the handoff carries a per-platform link set this line follows it without a second read of a data file.
const meetupEvents = EVENT_PAGES.meetup;
const discordEvents = EVENT_PAGES.discord;
const urls = inputs.config.data.URLs ?? {};

if (!selftest) {
  const fails = [];
  for (const route of ROUTES) {
    const r = runPage(DIST, route, meetupEvents, urls, discordEvents);
    console.log(`${route}: ${r.clusters.length} cluster(s) - ${r.summaries.join('  ;  ')}`);
    fails.push(...r.fails);
  }
  // The declared-platform rule, checked in the browser rather than in the bytes: a cluster can carry every
  // platform in the markup and still lose one after the island runs (D280 + D281 together).
  // Since D342 (round-4 D-B) the cluster is the page's standing row and carries only the standing platforms,
  // so this counts every `data-rsvp-platform` the page paints — the cluster's links AND the per-row primaries —
  // because "declared but painted nowhere" is the defect, and the primary is now painted in a row, not a cluster.
  // Reads the routes this gate walks, not the homepage: a rule keyed on `index.html` would report every declared
  // platform absent on every run, since the homepage's ways in are joinChannels rows, not sign-up clusters.
  const printed = ROUTES.flatMap((route) => {
    const f = pageOf(route);
    if (!f) return [];
    return [...readFileSync(f, 'utf8').matchAll(/data-rsvp-platform="([^"]*)"/g)].map((m) => m[1]);
  });
  const absent = Object.values(PLATFORMS).filter((p) => !printed.includes(p));
  if (absent.length) {
    fails.push(`no printed cluster offers ${absent.join(', ')} - src/config.json declares platforms the page never paints (D280)`);
  }
  if (fails.length) {
    console.log(`check:rsvp-preference: ${fails.length} failure(s)`);
    for (const f of fails) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log(`check:rsvp-preference: ok - ${ROUTES.length} route(s), ${ROUTES.length * 3} browser loads, canonical order preserved with no seed and with an unknown seed, ${PREF_SEED} first when stored, every cluster the same set of platforms the resolver offers; the two order assertions are conditional on a standing row of >= 2 platforms and are printed as SKIPPED where the row is degenerate (D358, R1), and the click path stores and the island adopts the platform it was sent`);
  process.exit(0);
}

let wrong = 0;
let cases = 0;
// /dates, not /: it is the only route with more than one cluster, and cross-row sync - the promise that
// one row's click reorders the others - can only be planted where there is a second row to fail.
// (The route moved from `/schedule` under D373; this gate's own selftest reads the built page, so the
// fixture route and the fixture chunk have to move together with the artifact.)
const CASE_ROUTE = '/dates';
const casePage = pageRel(CASE_ROUTE);
const home = homeOfRoute(CASE_ROUTE);
const chunkName = (home.match(/component-url="([^"]*SignUpLinksCluster[^"]*)"/) || [])[1];
if (!chunkName) {
  console.error(`check:rsvp-preference:selftest: the built ${CASE_ROUTE} page has no SignUpLinksCluster island, so there is nothing to plant defects into (npm run build first).`);
  process.exit(1);
}
const chunk = readFileSync(resolve(DIST, chunkName.replace(/^\//, '')), 'utf8');

for (const planting of plantings(home, casePage, chunkName, chunk)) {
  cases++;
  const copy = mkdtempSync(join(SCRATCH, 'case-'));
  // fixtureArtifact, not a bare cpSync: `/dates` is server-rendered (ADR-0012), so a plain copy of dist has
  // no dates/index.html for the plantings to edit and every case would report "targets a file the built page
  // does not contain" - a selftest that cannot plant is a selftest that is always green.
  fixtureArtifact(DIST, copy);
  let planted = false;
  for (const [rel, text] of Object.entries(planting.files)) {
    const target = join(copy, rel);
    if (!existsSync(target)) {
      console.log(`WRONG  ${planting.name}: targets ${rel}, which the built page does not contain - the gate cannot catch this class`);
      wrong++;
      continue;
    }
    if (text === readFileSync(target, 'utf8')) {
      console.log(`WRONG  ${planting.name}: the mutation changed nothing (the pattern it targets is not in the artifact)`);
      wrong++;
      continue;
    }
    writeFileSync(target, text);
    planted = true;
  }
  if (planted) {
    const plantedHtml = readFileSync(join(copy, casePage), 'utf8');
    const clusters = clustersIn(plantedHtml, meetupEvents, urls, discordEvents);
    const fails = verdict(runProbe(copy, CASE_ROUTE, PREF_SEED), clusters, CASE_ROUTE, PREF_SEED, bandOrderIn(plantedHtml));
    const named = fails.some((f) => f.includes(planting.want));
    console.log(`${named ? 'ok   ' : 'WRONG '} ${planting.name.padEnd(52)} ${named ? 'caught' : 'NOT caught'}  ${fails.length ? `(${fails[0].slice(0, 120)})` : '(gate silent)'}`);
    if (!named) wrong++;
  }
  rmSync(copy, { recursive: true, force: true });
}

// The clean control: the unmutated artifact must pass, or the gate is crying at everything.
const controlHtml = readFileSync(pageOf(CASE_ROUTE), 'utf8');
const controlFails = verdict(runProbe(DIST, CASE_ROUTE, PREF_SEED), clustersIn(controlHtml, meetupEvents, urls, discordEvents), CASE_ROUTE, PREF_SEED, bandOrderIn(controlHtml));
console.log(`${controlFails.length ? 'WRONG  ' : 'ok     '} control (unmutated dist) ${controlFails.length ? `failed: ${controlFails[0]}` : 'passed'}`);
if (controlFails.length) wrong++;
cases++;

console.log(`check:rsvp-preference:selftest: ${cases} cases, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
