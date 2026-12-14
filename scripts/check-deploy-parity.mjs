#!/usr/bin/env node
// check-deploy-parity.mjs — does the host a visitor reaches answer with the artifact this tree built?
//
//   node scripts/check-deploy-parity.mjs                       // hosts read from wrangler.toml triggers
//   node scripts/check-deploy-parity.mjs --host staging.matheapolis.com
//   node scripts/check-deploy-parity.mjs --preview .design/tmp/preview.json   // the host wrangler just published
//   node scripts/check-deploy-parity.mjs --selftest            // plantings + controls; no deploy needed
//
// WHY THIS EXISTS (MS80, S208, D603). Every gate in `verify` reads `dist/`. A green `verify` therefore says
// nothing about what a visitor is served — that is the defect **D245** recorded (production ran a 2026-10-31
// artifact for a week while 22 gates stayed green) and what `probe:live` was written to see. What no
// instrument did before MS80 was make the disagreement *stop a release*. `npm run deploy` and
// `npm run preview:deploy` run this gate **after** `wrangler deploy` / `wrangler preview`, so a deploy whose
// edge disagrees with the artifact it just shipped fails the release instead of shipping quietly.
//
// WHY IT IS NOT IN `verify` (**D269**): `verify` is offline by design and must run on a fresh clone with no
// credentials and no deploy; this gate needs a host that has already been deployed. `npm run verify:rig` does
// not carry it either (**S028**, **D291**) — it is not a rig-config check. Its reason is written here, in
// `docs/howto/edge-vs-artifact-parity.md` and in `AGENTS.md`, which is what `gate-skeleton.mjs --audit` reads
// so it is not reported as drift (**D269**).
//
// THE MECHANISM, measured (**S208**, **D603**) @measured 2026-12-08T07:24Z (Linux native, Node v24.22.1, curl)
// by `node .design/tmp-parity-diag.mjs` and `node .design/tmp-parity-origin.mjs`, against the two hosts this
// repo serves — `staging.matheapolis.com` and `matheapolis.com`, every built route, plain and `?parity=<nonce>`:
//
//   1. **The cache-bust changes nothing.** On both hosts, for every route, the plain URL and the same URL with
//      a query string never used return **byte-identical** bodies (`/` 37,246 b vs 37,246 b on staging; 12,763 b
//      vs 12,763 b at the apex). So the defect is NOT a stale entry keyed on the no-query URL, and a cache-key
//      change cannot fix it. `bust-disagrees` exists to catch that class if it ever appears; it did not fire.
//   2. **Neither host has this build's bytes.** The stylesheet this build writes is `dist/client/_astro/
//      Footer.DIn0B2vV.css`; on both hosts that exact URL answers **404**, while the stylesheet each served page
//      references answers **200** with `cache-control: public, max-age=31536000, immutable` — staging serves
//      `Footer.CsalHnOR.css`, the apex serves `Layout.b_fGKICv.css`, and neither name appears in any build of
//      this tree. A content-hashed asset name is the fingerprint: **the deployed bundle is a different build**.
//      `bundle-disagrees` is the rule that says so, and it is the only rule here that fired on the live hosts.
//   3. **The freshness stamp is not a deploy stamp.** `src/components/Footer.astro:13` computes
//      `buildDate = new Date()`, so on the two routes the Worker renders at request time (`/`, `/dates`,
//      `renderedRoutes()`) the stamp is the **day of the request**, while on the four routes the build prerenders
//      (`/chat`, `/join`, `/past`, `/404`) it is the day that file was built. Measured on one host in one run:
//      `/` printed `data-generated-on="2026-12-08"` and `/404` printed `2026-12-05`. A reader of the stamp cannot
//      tell a fresh deploy from a three-day-old one — which is how the staleness stayed invisible. `stamp-stale`
//      therefore compares the served stamp with the **deploy day**, and `facts-disagree` compares G6 only on the
//      prerendered routes, where the stamp really is a build fact.
//   4. **The apex is a deploy that never happened, not a cache.** `npx wrangler deployments list` for the Worker
//      named in `wrangler.toml` (`minneapolis-math-book-club`) ends at **2026-10-31T00:30:14Z**, version
//      `0633ca4b-f44a-45f1-8b8a-a810fd0cdb1b` @measured 2026-12-08T07:20Z, and the apex body matches it: title
//      `Math Enthusiasts Meetup`, 12,763 b for `/`, and **404** on `/dates`, `/join`, `/past` and `/events.ics`
//      while `dist/client` has a page for each. `route-not-served` is the rule that fires, and it fires on four
//      routes at once.
//   5. **What a prerendered route actually answers is a redirect.** `GET /chat` returns **307** with
//      `location: /chat/` on both hosts (the Workers asset router canonicalises the directory), and `/chat/`
//      answers 200. The gate follows the redirect and records it, so a route is judged on the bytes a browser
//      lands on, and the extra hop is visible in the printout rather than hidden.
//   6. **A feed is data, not a build.** `dist/client/events.ics` and `https://staging.matheapolis.com/events.ics`
//      are **byte-identical** on 2026-12-08 even though that host is not running this build (fact 2): every
//      `DTSTAMP` in the file is the publisher's own `20261113T170533Z`, not a generation time. So a host can serve a
//      perfect feed from a stale deploy, and the apex can 404 the feed while serving a feed-shaped 200 elsewhere.
//      `feed-disagrees` and `bundle-disagrees` are independent verdicts and a green one says nothing about the other.
//   7. **A handle is read from its card, not from a window.** The first live run reported `facts-disagree` on
//      `/dates` because the artifact's row for 2026-12-09 appeared to carry no `data-row-label`: that row inlines an
//      SVG symbol whose `d` attribute runs ~1,100 characters before its heading, and the extraction read 1,200
//      characters after the row's opening tag @measured 2026-12-08 by `node scripts/check-deploy-parity.mjs --host
//      staging.matheapolis.com`. That is a gate inventing a defect. `groundTruth` now walks the card's subtree, the
//      same walk `check:row-labels` and `check:cta-duplicates` use (**D467**), and the selftest holds both halves of
//      the lesson.
//
// THE NINE GROUND-TRUTH NODES (G1-G9). A page's meaning is carried by a short list of handles the other gates
// already own: the nav chip's date and its accessible name, the hero's date and role heading, every `<time>` the
// page paints, the venue handles, every row's date and label, the provenance stamps, the calendar and RSVP exits,
// the thread census, and the page's identity line. If the served page and the artifact disagree about any of
// them, a visitor is reading a different site than the one under review.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { servedRoutes, pageFile, snapshotManifest, renderedRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const JSON_OUT = args.includes('--json');
const NO_LIVE = args.includes('--no-live');
const flagValue = (flag) => {
  const eq = args.find((a) => a.startsWith(`--${flag}=`));
  if (eq) return eq.split('=')[1];
  const i = args.indexOf(`--${flag}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};
const DIST = flagValue('dist') ?? 'dist/client';
const FETCH_TIMEOUT = Number(process.env.PARITY_TIMEOUT_MS || 15000);
const ASSET_LIMIT = Number(process.env.PARITY_ASSET_LIMIT || 12);
// A deploy is "today" in the site's own calendar zone, never the rig's local zone (**D188**).
const DEPLOY_DATE = flagValue('deploy-date') || process.env.PARITY_DEPLOY_DATE
  || new Date().toLocaleDateString('en-CA', { timeZone: (json('src/config.json')?.calendar?.timezone) || 'America/Chicago' });

function json(p) { try { return JSON.parse(readFileSync(resolve(p), 'utf8')); } catch { return null; } }

/** The hosts a `wrangler deploy` of this config attaches: the Custom Domains in `routes`. This is deliberately
 *  read from the same file `wrangler deploy` reads — one home for the trigger list — so a gate wired after the
 *  deploy cannot be pointed at a host the deploy does not serve. `--host` (repeatable) and PARITY_HOST override
 *  it for a Preview, whose hostname wrangler prints rather than the config declaring. */
export const configHosts = (configPath = 'wrangler.toml') => {
  let text;
  try { text = readFileSync(resolve(configPath), 'utf8'); } catch { return []; }
  const hosts = new Set();
  for (const m of text.matchAll(/\{\s*pattern\s*=\s*"([^"]+)"\s*,\s*custom_domain\s*=\s*true\s*\}/g)) hosts.add(m[1]);
  return [...hosts];
};
/** `--host <hostname>` and `--host=<hostname>`, repeatable. A Preview's hostname is in no config file, so the
 *  operator must be able to name it on the command line - in whichever form they happen to type it. A bare
 *  `--host` with nothing after it is refused rather than silently falling back to the config hosts, which is how
 *  a gate ends up checking the wrong edge while printing a hostname the run never used. */
const hostFlags = () => {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = String(args[i]);
    if (a.startsWith('--host=')) { out.push(a.slice('--host='.length)); continue; }
    if (a === '--host') {
      const v = args[i + 1] === undefined ? '' : String(args[i + 1]);
      if (!v || v.startsWith('--')) {
        console.error('check:deploy-parity: --host needs a hostname after it (or write --host=<hostname>).');
        process.exit(1);
      }
      out.push(v); i++;
    }
  }
  return out.filter(Boolean);
};
const HOSTS = [
  ...hostFlags(),
  ...(process.env.PARITY_HOST ?? '').split(',').map((s) => s.trim()).filter(Boolean),
].concat(flagValue('preview') ? previewHosts(flagValue('preview')) : []);
/** `wrangler preview --json` writes the Preview it published; its hostname is not in any config file.
 *  Tolerant extraction on purpose: if the shape changes the gate says so loudly rather than checking nothing.
 *  The pattern keeps EVERY label of the hostname: the pattern typed before 2026-12-09 kept only the last two
 *  (`chexxor.workers.dev` — the account subdomain, which resolves to nothing), so the gate checked an edge that
 *  does not exist and printed seven `route-not-served` FAILs for a Preview deploy that had taken
 *  @measured 2026-12-09 against `.design/preview-deploy.json` (Linux native). Pure so the selftest can plant it. */
export function extractPreviewHosts(text) {
  return [...new Set([...text.matchAll(/([a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9-]+)*\.workers\.dev)/gi)].map((m) => m[1]))];
}
function previewHosts(file) {
  let text;
  try { text = readFileSync(resolve(file), 'utf8'); } catch { return []; }
  const hosts = extractPreviewHosts(text);
  if (!hosts.length) {
    console.error(`check:deploy-parity: --preview ${file} contains no workers.dev hostname. The gate cannot check an edge it cannot name — run \`wrangler preview --json > ${file}\` and pass that file, or pass --host.`);
    process.exit(1);
  }
  return hosts;
}

/** ---------- the nine ground-truth nodes ---------- */
const decode = (s) => String(s)
  .replace(/&#39;|&apos;|&#x27;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&amp;/g, '&')
  .replace(/&ndash;|&#8211;|&mdash;|&#8212;/g, '\u2013');
const attrList = (html, name) => [...html.matchAll(new RegExp(`\\b${name}="([^"]*)"`, 'g'))].map((m) => m[1]);
const attrOf = (attrs, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1] ?? '';
const textOf = (html, re) => [...html.matchAll(re)].map((m) => String(m[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
const tagOf = (open) => /^<([a-zA-Z][a-zA-Z0-9]*)\b/.exec(open)?.[1] ?? 'div';
/** The subtree of an element: everything up to its matching close tag, depth counted on that tag alone - the same
 *  walk `check:row-labels` and `check:cta-duplicates` use (D467). A parity gate that reads a card's handles has to
 *  read the CARD, not a fixed number of characters after its opening tag: the `/dates` row for 2026-12-09 inlines an
 *  SVG symbol whose `d` attribute runs ~1,100 characters before that row's `data-row-label`, so a 1,200-character
 *  window read the row as carrying **no label at all** and reported a `facts-disagree` against a page the edge was
 *  serving correctly - a gate that invents a defect is worse than a gate that misses one
 *  @measured 2026-12-08 by `node scripts/check-deploy-parity.mjs --host staging.matheapolis.com`. */
const subtree = (html, startIdx, tag) => {
  let depth = 0;
  for (const m of html.slice(startIdx).matchAll(new RegExp(`<(\/?)(?:${tag})\b[^>]*>`, 'g'))) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(startIdx, startIdx + m.index + m[0].length);
  }
  return html.slice(startIdx);
};
const timeText = (html) => [...html.matchAll(/<time\b([^>]*)>([\s\S]*?)<\/time>/g)]
  .map((m) => `${(m[1].match(/datetime="(\d{4}-\d{2}-\d{2})"/) ?? [])[1] ?? ''}=${decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()}`);

export const groundTruth = (html) => ({
  G1_nav: [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
    .filter((m) => /data-nav-date="(\d{4}-\d{2}-\d{2})"/.test(m[1] + m[2]))
    .map((m) => `aria=${attrOf(m[1], 'aria-label')}|date=${(m[0].match(/data-nav-date="(\d{4}-\d{2}-\d{2})"/) ?? [])[1]}`),
  G2_hero: (() => {
    const tag = /<div[^>]*data-surface="next-meeting"[^>]*>/.exec(html);
    if (!tag) return [];
    const date = (tag[0].match(/data-date="(\d{4}-\d{2}-\d{2})"/) ?? [])[1] ?? '';
    // Bounded to the hero card's own subtree: an open-ended slice reads the first label after the hero, which on
    // `/dates` belongs to a later row, so the hero would report whatever the next card says. The handle is read
    // on whatever element carries it - round 18's unification put it on the kicker's `<p>`, not a heading; a
    // reader pinned to a tag shape reads the handle as absent the day the markup moves (the D265 class, the
    // same read `check:row-labels` uses).
    const label = (/<(?:p|h\d)\b[^>]*data-row-label="([^"]*)"/.exec(subtree(html, tag.index, tagOf(tag[0]))) ?? [])[1] ?? '';
    return [`date=${date}|label=${label}`];
  })(),
  G3_clocks: timeText(html),
  G4_venue: [...html.matchAll(/data-venue-name="([^"]*)"|data-venue-address="([^"]*)"/g)].map((m) => m[1] ?? m[2]),
  G5_rows: [...html.matchAll(/<(li|div)\b[^>]*data-surface="row"[^>]*>/g)].map((tag) => {
    const sub = subtree(html, tag.index, tag[1]);
    return `date=${(tag[0].match(/data-date="(\d{4}-\d{2}-\d{2})"/) ?? [])[1] ?? ''}|label=${(sub.match(/<(?:p|h\d)\b[^>]*data-row-label="([^"]*)"/) ?? [])[1] ?? ''}`;
  }),
  G6_stamps: [...new Set([...attrList(html, 'data-generated-on'), ...textOf(html, /Last checked [A-Za-z]{3} \d{1,2}, \d{4}/g)])],
  G7_exits: [...new Set([...attrList(html, 'data-rsvp-platform'), ...attrList(html, 'data-rsvp-date')])],
  G8_census: [...new Set([...attrList(html, 'data-thread-count'), ...attrList(html, 'data-thread-group')])],
  G9_identity: [
    (/<title>([^<]*)<\/title>/.exec(html) ?? [])[1] ?? '',
    (/<meta name="description" content="([^"]*)"/.exec(html) ?? [])[1] ?? '',
    (/<h1[^>]*>([^<]*)<\/h1>/.exec(html) ?? [])[1] ?? '',
  ],
});

/** Every file under `dist/client/_astro`, by the URL that serves it. A content-hashed name is the build's
 *  fingerprint: it exists in exactly one build, so it answers "is THIS build deployed" with one HEAD. */
export const buildAssets = (distDir = DIST) => {
  const dir = resolve(distDir, '_astro');
  const out = new Set();
  if (!existsSync(dir)) return out;
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name), join(rel, e.name));
      else out.add(`/_astro/${join(rel, e.name).replaceAll('\\', '/')}`);
    }
  };
  walk(dir, '');
  return out;
};
const referencedAssets = (html) => [...new Set([...html.matchAll(/(?:src|href)="(\/_astro\/[^"?]+)/g)].map((m) => m[1]))];

/** ---------- the verdict: one small pure function per rule, so a finding names one mechanism ---------- */
const ruleServed = (route, s) => (s && s.status === 200) ? []
  : s ? [{ rule: 'route-not-served', detail: `https://${s.host}${route} answered ${s.status}${s.redirect ? ` (redirected to ${s.redirect})` : ''}; the artifact has a page for it. A route the edge 404s while the build emits a file is a deploy that did not take - the apex case @measured 2026-12-08: /dates, /join, /past and /events.ics all answered 404 while dist/client holds a page for each.` }]
  : [{ rule: 'route-not-checked', detail: `${route} was not fetched.` }];

const ruleBust = (route, s) => (s.bust !== null && s.bust !== s.body)
  ? [{ rule: 'bust-disagrees', detail: `https://${s.host}${route} and the same URL with a cache-busting query return different bytes (${s.body.length} vs ${s.bust.length}). The plain URL is being served from a cache the bust bypassed: the edge is answering with a copy, not with the Worker.` }]
  : [];

/** The fingerprint rule. A content-hashed asset name belongs to exactly one build, so a served page that
 *  references one this build does not write is being served by a different deploy whatever its text says.
 *  This is the rule that fired on both live hosts on 2026-12-08. */
const ruleBundle = (route, s, buildAssetSet) => {
  const foreign = referencedAssets(s.body).filter((a) => buildAssetSet.size && !buildAssetSet.has(a));
  if (!foreign.length) return [];
  const own = [...buildAssetSet].filter((a) => a.endsWith('.css')).join(' ') || 'no CSS at all';
  return [{ rule: 'bundle-disagrees', detail: `the page served at https://${s.host}${route} references ${foreign.join(' ')}, which this build does not write (dist/client/_astro holds ${own}). A content-hashed asset name belongs to one build, so the edge is serving a bundle this tree did not deploy. The freshness stamp cannot tell you that: on one host in one run / printed 2026-12-08 and /404 printed 2026-12-05.` }];
};

/** The mirror rule: an asset this build DOES write, answered 404 at the edge — the deploy took, its files did not.
 *  `s.assets` is the list the LIVE run attaches per route; a shared bag of fetched statuses made this rule fire in
 *  the selftest and stay silent against a real host (**D471**: a rule that reads a handle must be given it). */
const ruleAssets = (route, s, assets) => (s.assets ?? [])
  .filter((url) => assets[url] !== undefined && assets[url] !== 200)
  .map((url) => ({ rule: 'asset-not-served', detail: `the page served at ${route} references ${url}, which the edge answers ${assets[url]}. A page whose own stylesheet or image is not there is rendering against a bundle that is not deployed.` }));

/** G6 is a build fact only on a prerendered page. On a route the Worker renders, `data-generated-on` carries the
 *  day of the request (`src/components/Footer.astro:13`), so comparing it with a build-day artifact would make
 *  this gate red on a host serving correctly; the rule for those routes is `ruleStamp` instead. */
const ruleFacts = (route, s, want, prerendered) => {
  if (want === undefined || s.body === want) return [];
  const gs = groundTruth(s.body), ga = groundTruth(want);
  const diff = Object.keys(gs)
    .filter((k) => k !== 'G6_stamps' || prerendered.has(route))
    .filter((k) => JSON.stringify(gs[k]) !== JSON.stringify(ga[k]));
  if (!diff.length) return [];
  return [{ rule: 'facts-disagree', detail: `https://${s.host}${route} does not say what the artifact says. ${diff.map((k) => `${k}: served ${JSON.stringify(gs[k])} vs artifact ${JSON.stringify(ga[k])}`).join('  ')}. The bytes are ${s.body.length} against ${want.length}; the difference is in the ${diff.join(', ')} nodes.` }];
};

const ruleStamp = (route, s, prerendered, deployDate) => {
  if (prerendered.has(route)) return [];
  const newest = attrList(s.body, 'data-generated-on').filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)).sort().at(-1);
  if (!newest || newest >= deployDate) return [];
  return [{ rule: 'stamp-stale', detail: `https://${s.host}${route} prints data-generated-on="${newest}", older than the deploy day ${deployDate}. On a route the Worker renders, that handle is written when the request is answered, so a page carrying an older day was answered by an older deploy or served from a cached render.` }];
};

const stampOf = (b) => (b.match(/DTSTAMP:(\d{8}T\d{6}Z)/) ?? [])[1] ?? 'none';
const ruleFeed = (served, artifact) => {
  const ics = served['/events.ics'], want = artifact['/events.ics'];
  if (!ics || want === undefined) return [];
  if (ics.status !== 200) return [{ rule: 'route-not-served', detail: `https://${ics.host}/events.ics answered ${ics.status}; a calendar subscriber is asking for the schedule and the edge has no feed. dist/client/events.ics is ${want.length} b.` }];
  if (ics.body === want) return [];
  return [{ rule: 'feed-disagrees', detail: `the served /events.ics (${ics.body.length} b, DTSTAMP ${stampOf(ics.body)}) is not the file this build wrote (${want.length} b, DTSTAMP ${stampOf(want)}). A calendar subscriber is reading a schedule the gates audited and the edge did not ship.` }];
};

export const parityFindings = ({ routes, served, artifact, assets = {}, buildAssetSet = new Set(), prerendered = new Set(), deployDate = DEPLOY_DATE }) => {
  const perRoute = (route) => {
    const s = served[route];
    if (!s || s.status !== 200) return ruleServed(route, s);
    return [
      ...ruleBust(route, s),
      ...ruleBundle(route, s, buildAssetSet),
      ...ruleAssets(route, s, assets),
      ...ruleFacts(route, s, artifact[route], prerendered),
      ...ruleStamp(route, s, prerendered, deployDate),
    ];
  };
  /** `/events.ics` is owned by `ruleFeed`, which knows what a calendar subscriber is owed. Running the page rules
   *  over it too reported the same 404 twice under two rules, and a finding that names two rules for one defect
   *  reads as two defects. */
  const pageRules = routes.filter((r) => r !== '/events.ics').flatMap(perRoute);
  return [...pageRules, ...ruleFeed(served, artifact)];
};

/** ---------- live run ---------- */
async function fetchText(url, opts = {}) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), FETCH_TIMEOUT);
  try {
    const res = await fetch(url, { redirect: 'manual', signal: ac.signal, headers: { accept: 'text/html,application/xhtml+xml,application/calendar+xml,*/*' } });
    let status = res.status, redirect = null, final = res;
    if (status >= 301 && status < 400 && opts.follow !== false) {
      redirect = res.headers.get('location');
      final = await fetch(new URL(redirect, url), { redirect: 'follow', signal: ac.signal }).then((r) => r.ok ? r : res).catch(() => res);
      status = final.status;
    }
    const body = status === final.status && final !== res ? await final.text() : (final === res ? await res.text() : await final.text());
    return { status, body, headers: Object.fromEntries(final.headers.entries()), redirect };
  } catch (e) {
    return { status: 0, body: '', headers: {}, error: String(e.message) };
  } finally { clearTimeout(t); }
}

function artifactBodies() {
  const out = {};
  for (const route of servedRoutes(DIST)) {
    const f = pageFile(route, DIST);
    if (f && existsSync(f)) out[route] = readFileSync(f, 'utf8');
  }
  const ics = resolve(DIST, 'events.ics');
  if (existsSync(ics)) out['/events.ics'] = readFileSync(ics, 'utf8');
  return out;
}

const headerLine = (s) => `cf=${s.headers['cf-cache-status'] ?? 'none'} age=${s.headers['age'] ?? 'no age header'} cc=${s.headers['cache-control'] ?? 'none'}`;

async function runLive(host, artifact) {
  const sha = (process.env.GIT_SHA || execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim() || 'parity').trim();
  const routes = Object.keys(artifact);
  const served = {}, assets = {}, seen = new Set();
  const assetSet = buildAssets();
  for (const route of routes) {
    if (route === '/events.ics') continue;
    const plain = await fetchText(`https://${host}${route}`);
    const bust = await fetchText(`https://${host}${route}?parity=${sha}`);
    // Each route carries the asset URLs ITS OWN page references, so `ruleAssets` can judge them (D471: a rule that
    // reads a handle must be given the handle). A shared bag of fetched statuses made `asset-not-served` fire in
    // the selftest and stay silent in the deploy chain, which is the worst of both.
    const refs = plain.status === 200 ? referencedAssets(plain.body).map((a) => `https://${host}${a}`) : [];
    const checked = refs.slice(0, ASSET_LIMIT);
    for (const url of checked) {
      if (seen.has(url)) continue;
      seen.add(url);
      assets[url] = (await fetchText(url, { follow: false })).status;
    }
    served[route] = { host, status: plain.status, body: plain.body, bust: bust.body, headers: plain.headers, redirect: plain.redirect, assets: checked };
  }
  if (artifact['/events.ics']) {
    const ics = await fetchText(`https://${host}/events.ics`);
    served['/events.ics'] = { host, status: ics.status, body: ics.body, bust: null, headers: ics.headers };
  }
  return { routes, served, assets, assetSet };
}

const verdictFor = (live, artifact) => parityFindings({
  routes: live.routes, served: live.served, artifact, assets: live.assets, buildAssetSet: live.assetSet,
  prerendered: new Set(servedRoutes(DIST).filter((r) => !renderedRoutes(DIST).includes(r))),
});

if (SELFTEST) {
  const artifact = artifactBodies();
  const routes = Object.keys(artifact);
  const assetSet = buildAssets();
  const rendered = servedRoutes(DIST).filter((r) => !renderedRoutes(DIST).includes(r));
  const prerendered = new Set(servedRoutes(DIST).filter((r) => !rendered.includes(r)));
  /** The fixture models a host that answered **today** with this build's bytes. On a route the Worker renders,
   *  `data-generated-on` is the day of the request (`src/components/Footer.astro:13`), so the artifact's own
   *  snapshot - rendered on the build day - would make every fixture look stale. The control re-stamps the
   *  rendered routes to the deploy day and leaves the prerendered files carrying the stamp the build wrote. */
  const reStamp = (html, day) => html.replaceAll(/data-generated-on="\d{4}-\d{2}-\d{2}"/g, `data-generated-on="${day}"`);
  const clean = Object.fromEntries(routes.map((r) => {
    const body = prerendered.has(r) || r === '/events.ics' ? artifact[r] : reStamp(artifact[r], DEPLOY_DATE);
    return [r, { host: 'fixture.test', status: 200, body, bust: body, headers: {}, assets: [] }];
  }));
  const cases = [];
  /** A planting that moves a page's bytes moves BOTH fetches - plain and cache-busted are the same edge - so a
   *  planting that moved one of them would report `bust-disagrees` for a defect nobody planted. The bust planting
   *  below is the one that moves `bust` alone, and its body stays the clean one, so this pass leaves it alone. */
  const plant = (name, mutate, want) => {
    const served = JSON.parse(JSON.stringify(clean));
    mutate(served);
    for (const r of routes) if (served[r].body !== clean[r].body && served[r].bust === clean[r].bust) served[r].bust = served[r].body;
    const got = parityFindings({ routes, served, artifact, assets: {}, buildAssetSet: assetSet, prerendered }).map((f) => f.rule);
    cases.push({ name, got, want, ok: want.length === 0 ? got.length === 0 : want.every((w) => got.includes(w)) });
  };
  const findRoute = (pred) => routes.find((x) => pred(x));
  const FOREIGN = '/_astro/Layout.b_fGKICv.css'; // the name the apex actually served on 2026-12-08; no build of this tree writes it

  plant('control: the host serves this build byte for byte, today', () => {}, []);
  // G1 (the nav date node) has no subject while the nav paints no date — the operator retired the chip on
  // 2026-12-14. The facts-disagree class is proven by the G2/G5/G6 plantings below; if a nav date ever
  // returns, G1's planting returns with it (the G1_nav reader above is unchanged and reads it again).
  plant('the hero heading painted for a day that has passed (facts-disagree G2)', (s) => {
    const r = findRoute((x) => clean[x].body.includes('data-surface="next-meeting"'));
    s[r].body = s[r].body.replace(/data-row-label="[^"]*"/, 'data-row-label="Today\'s meeting"');
  }, ['facts-disagree']);
  plant('a prerendered page carrying a stamp from an older build (facts-disagree G6)', (s) => {
    const r = findRoute((x) => prerendered.has(x) && clean[x].body.includes('data-generated-on'));
    if (!r) return cases.push({ name: 'prerendered-stamp planting: no prerendered page carries the stamp', got: [], want: [], ok: false });
    s[r].body = s[r].body.replace(/data-generated-on="\d{4}-\d{2}-\d{2}"/, 'data-generated-on="2026-10-31"');
  }, ['facts-disagree']);
  plant('a rendered page stamped before the deploy day (stamp-stale)', (s) => {
    const r = findRoute((x) => !prerendered.has(x) && clean[x].body.includes('data-generated-on'));
    if (!r) return cases.push({ name: 'stamp-stale planting: no rendered page carries the stamp', got: [], want: [], ok: false });
    s[r].body = s[r].body.replace(/data-generated-on="\d{4}-\d{2}-\d{2}"/, 'data-generated-on="2026-10-31"');
  }, ['stamp-stale']);
  plant('control: a rendered page stamped the deploy day is not stale', (s) => {
    const r = findRoute((x) => !prerendered.has(x) && clean[x].body.includes('data-generated-on'));
    if (!r) return cases.push({ name: 'rendered-stamp control: no rendered page carries the stamp', got: [], want: [], ok: false });
    s[r].body = reStamp(s[r].body, DEPLOY_DATE);
  }, []);
  plant('the served page references an asset this build does not write (bundle-disagrees) - the apex case, planted', (s) => {
    const r = findRoute((x) => referencedAssets(clean[x].body).length);
    s[r].body = s[r].body.replaceAll(referencedAssets(clean[r].body)[0], FOREIGN);
  }, ['bundle-disagrees']);
  /** G5 read from a fixed window, and G5 read from the card. The control is red the moment the extraction goes back
   *  to a window - the shipped `/dates` row is the witness - and the planting is red if a handle that sits deep in a
   *  card stops being read. Neither is satisfied by a fixture the gate itself writes. */
  const rowHeads = (html) => [...html.matchAll(/<(li|div)\b[^>]*data-surface="row"[^>]*>/g)].map((tag) => {
    const sub = subtree(html, tag.index, tag[1]);
    // The label handle on whatever element carries it - round 18 put it on the kicker's `<p>`, and a reader
    // pinned to h2-h6 reads every row as label-less (the D265 class, the same read `check:row-labels` uses).
    const head = /<(?:p|h\d)\b[^>]*data-row-label="([^"]*)"/.exec(sub);
    return { tagAt: tag.index, depth: head ? head.index : -1, at: tag.index + (head ? head.index : 0), label: head?.[1] ?? '' };
  });
  {
    const blank = routes.flatMap((r) => rowHeads(clean[r].body).filter((h) => h.depth < 0).map((h) => `${r}#${h.tagAt}`));
    const deepest = Math.max(0, ...routes.map((r) => Math.max(-1, ...rowHeads(clean[r].body).map((h) => h.depth))));
    cases.push({
      name: 'control: every row this build paints yields a label, so G5 reads the card (no window regression)',
      got: blank, want: [], ok: blank.length === 0,
      note: `the deepest row label in the shipped artifact sits ${deepest} characters inside its card - a 1,200-character window read past it and reported a defect that was not there`,
    });
    const r = findRoute((x) => rowHeads(clean[x].body).some((h) => h.depth > 1200));
    if (!r) cases.push({ name: 'deep-label planting: the artifact has no row label past 1,200 characters, so the window bug could not be planted', got: [], want: [], ok: false });
    else {
      const deep = rowHeads(clean[r].body).filter((h) => h.depth > 1200).sort((a, b) => b.depth - a.depth)[0];
      const s = JSON.parse(JSON.stringify(clean));
      s[r].body = s[r].body.slice(0, deep.at) + s[r].body.slice(deep.at).replace(/data-row-label="[^"]*"/, 'data-row-label="Parity probe label"');
      s[r].bust = s[r].body;
      const got = parityFindings({ routes, served: s, artifact, assets: {}, buildAssetSet: assetSet, prerendered });
      const named = got.some((f) => f.rule === 'facts-disagree' && f.detail.includes('G5_rows'));
      cases.push({ name: `a row label handle ${deep.depth} characters inside its card carries the label (facts-disagree G5)`, got: got.map((f) => f.rule), want: ['facts-disagree'], ok: named });
    }
  }
  {
    /** One 404 must name one rule. The first run reported the apex feed twice - once from the per-route pass, once
     *  from the feed rule - which a reader counts as two defects. */
    const s = JSON.parse(JSON.stringify(clean));
    if (!s['/events.ics']) cases.push({ name: 'feed dedupe case: no /events.ics in the artifact', got: [], want: [], ok: false });
    else {
      s['/events.ics'].status = 404;
      const got = parityFindings({ routes, served: s, artifact, assets: {}, buildAssetSet: assetSet, prerendered });
      const n = got.filter((f) => f.rule === 'route-not-served').length;
      cases.push({ name: 'the feed 404s once and names the rule once (no double report)', got: got.map((f) => f.rule), want: ['route-not-served'], ok: n === 1 });
    }
  }
  /** The hostname extraction (2026-12-09, measured): wrangler prints a Preview URL whose hostname carries
   *  THREE labels before `workers.dev` (`staging-minneapolis-math-book-club.chexxor.workers.dev`). The typed
   *  pattern kept only the last two, so the gate extracted the account subdomain `chexxor.workers.dev` — which
   *  resolves to nothing — and reported seven `route-not-served` FAILs against an edge it never could reach,
   *  on a deploy that had taken. The planting feeds the shape wrangler actually printed and requires every
   *  label back, plus the account subdomain alone NOT back. */
  {
    const wranglerShape = 'Preview URL:        https://staging-minneapolis-math-book-club.chexxor.workers.dev\nUnique Deployment:  https://b3547f06-minneapolis-math-book-club.chexxor.workers.dev';
    const got = extractPreviewHosts(wranglerShape);
    const want = 'staging-minneapolis-math-book-club.chexxor.workers.dev';
    cases.push({
      name: 'a multi-label Preview hostname keeps every label (the 2026-12-09 truncation, planted)',
      got: got.length ? got : ['nothing extracted'],
      want: [want],
      ok: got.includes(want) && got.includes('b3547f06-minneapolis-math-book-club.chexxor.workers.dev') && !got.some((h) => h === 'chexxor.workers.dev'),
    });
    const single = extractPreviewHosts('https://minneapolis-math-book-club.chexxor.workers.dev');
    cases.push({
      name: 'control: a two-label hostname still extracts whole',
      got: single.length ? single : ['nothing extracted'],
      want: ['minneapolis-math-book-club.chexxor.workers.dev'],
      ok: single.includes('minneapolis-math-book-club.chexxor.workers.dev'),
    });
  }
  // The handle mutation (D471): the bundle rule must read the asset references, not any string in the page that
  // happens to name a foreign asset. A page that carries this build's own asset and mentions the old name in
  // prose must not fire the rule.
  {
    const s = JSON.parse(JSON.stringify(clean));
    const r = findRoute((x) => referencedAssets(clean[x].body).length);
    s[r].body = s[r].body.replace('<title>', `<title>${FOREIGN} `);
    s[r].bust = s[r].body;
    const got = parityFindings({ routes, served: s, artifact, assets: {}, buildAssetSet: assetSet, prerendered }).map((f) => f.rule);
    cases.push({ name: 'handle mutation (D471): the bundle rule reads href/src, not a page that only mentions the name', got, want: ['facts-disagree'], ok: got.includes('facts-disagree') && !got.includes('bundle-disagrees') });
  }
  plant('the whole host is an older deploy: foreign assets and four 404s (the measured apex, planted)', (s) => {
    for (const r of routes) {
      for (const a of referencedAssets(clean[r].body)) s[r].body = s[r].body.replaceAll(a, FOREIGN);
      if (r !== '/' && r !== '/events.ics') s[r].status = 404;
    }
  }, ['bundle-disagrees', 'route-not-served']);
  plant('the edge 404s a route the build emits (route-not-served)', (s) => {
    const r = findRoute((x) => x !== '/' && x !== '/events.ics'); s[r].status = 404;
  }, ['route-not-served']);
  plant('the cache-busted URL returns different bytes (bust-disagrees)', (s) => {
    const r = findRoute((x) => x !== '/'); s[r].bust = '<html><body>different</body></html>';
  }, ['bust-disagrees']);
  if (clean['/events.ics']) {
    plant('the calendar feed answered 404 (route-not-served)', (s) => { s['/events.ics'].status = 404; }, ['route-not-served']);
    plant('the calendar feed served from an older harvest (feed-disagrees)', (s) => {
      s['/events.ics'].body = s['/events.ics'].body.replace(/DTSTAMP:\d{8}T\d{6}Z/, 'DTSTAMP:20261031T000000Z');
    }, ['feed-disagrees']);
    plant('the calendar feed served from a NEWER harvest than this build (feed-disagrees)', (s) => {
      s['/events.ics'].body = s['/events.ics'].body.replace(/DTSTAMP:\d{8}T\d{6}Z/, 'DTSTAMP:20270101T000000Z');
    }, ['feed-disagrees']);
  } else {
    cases.push({ name: 'no /events.ics in the artifact, so both feed plantings would be blind', got: [], want: [], ok: false });
  }
  {
    const s = JSON.parse(JSON.stringify(clean));
    const r = findRoute((x) => x !== '/' && x !== '/events.ics');
    const url = `https://fixture.test${[...assetSet][0] ?? '/_astro/none.css'}`;
    s[r].assets = [url];
    const verdict = (code) => parityFindings({ routes, served: s, artifact, assets: { [url]: code }, buildAssetSet: assetSet, prerendered }).map((f) => f.rule);
    cases.push({ name: 'an asset this build writes, answered 404 at the edge (asset-not-served)', got: verdict(404), want: ['asset-not-served'], ok: verdict(404).includes('asset-not-served') });
    cases.push({ name: 'control: the referenced asset answers 200', got: verdict(200), want: [], ok: verdict(200).length === 0 });
  }
  /** The live control. A deploy is the operator's (**D124**, **D42**), so the selftest cannot assert that a live
   *  host carries THIS tree's bytes - it would be red on a host that is merely not up to date, and the delegate
   *  is not allowed to deploy. What a live host can prove without a deploy is the cache-key half: it answers, and
   *  the plain URL and the cache-busted URL return the same bytes. The bundle fingerprint is **reported** here and
   *  **failed** by the deploy chain, which runs the gate against the host it just published. */
  if (!NO_LIVE) {
    for (const host of (HOSTS.length ? HOSTS : configHosts()).slice(0, 1)) {
      try {
        const live = await runLive(host, artifact);
        const answered = Object.entries(live.served).filter(([, x]) => x.status >= 200 && x.status < 300);
        if (!answered.length) {
          cases.push({ name: `live ${host} answered nothing (reported, not asserted)`, got: [], want: [], ok: true, note: 'no route returned 2xx: DNS or the deploy is down. That is the operator\'s incident, and the runbook docs/howto/edge-vs-artifact-parity.md is the route to it.' });
        } else {
          const mism = answered.filter(([, x]) => x.bust !== null && x.bust !== x.body).map(([r]) => r);
          const foreign = answered.filter(([, x]) => referencedAssets(x.body).some((a) => !live.assetSet.has(a))).map(([r]) => r);
          cases.push({
            name: `control: the live ${host} answers and the cache-bust returns the same bytes on all ${answered.length} routes`,
            got: mism.map((r) => `bust-disagrees:${r}`), want: [], ok: mism.length === 0,
            note: `${mism.length ? 'bust differs on ' + mism.join(', ') + ' - a cached HTML entry the bust bypassed' : 'bust === plain on every route, so the cache key is not the mechanism on this host'}; bundle fingerprint: ${foreign.length ? `${foreign.length}/${answered.length} served pages reference an asset this build does not write (${foreign.join(', ')}) - a deploy lag, reported here, failed by the deploy chain` : 'every served page references an asset this build writes'}`,
          });
        }
      } catch (e) {
        cases.push({ name: `live ${host} unreachable (reported, not asserted)`, got: [], want: [], ok: true, note: String(e.message) });
      }
    }
  }
  let bad = 0;
  for (const c of cases) {
    if (!c.ok) bad++;
    console.log(`  ${c.ok ? 'ok   ' : 'FAIL '} ${c.name.padEnd(78)} ${c.got.length ? c.got.join(',') : 'nothing'}`);
    if (c.note) console.log(`         ${c.note}`);
  }
  console.log(`check:deploy-parity selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}

const hosts = HOSTS.length ? HOSTS : configHosts();
if (!hosts.length) {
  console.error('check:deploy-parity: no host to check. wrangler.toml declares no custom_domain route; pass --host <hostname> (or PARITY_HOST) for a Preview.');
  process.exit(1);
}
const artifact = artifactBodies();
if (!Object.keys(artifact).length) {
  console.error('check:deploy-parity: no artifact to compare against - run npm run build first (the gate compares the served bytes with dist/, never with src/).');
  process.exit(1);
}

const manifest = snapshotManifest();
const prerendered = servedRoutes(DIST).filter((r) => !renderedRoutes(DIST).includes(r));
console.log(`check:deploy-parity @ ${new Date().toISOString().slice(0, 19)}Z (Linux native, Node ${process.version})`);
console.log(`  hosts ${hosts.join(' ')}  artifact ${DIST}  routes ${Object.keys(artifact).length}  prerendered ${prerendered.join(' ')}  rendered at request time ${renderedRoutes(DIST).join(' ')}  build stamp ${manifest?.artifactStamp ? new Date(manifest.artifactStamp).toISOString().slice(0, 19) + 'Z' : 'none'}  deploy day ${DEPLOY_DATE}`);
let fails = [];
for (const host of hosts) {
  const live = await runLive(host, artifact);
  console.log(`  --- ${host} ---`);
  for (const route of live.routes) {
    const s = live.served[route];
    if (!s) continue;
    const bust = s.bust === null ? 'n/a' : (s.bust === s.body ? 'same' : 'DIFFERENT');
    console.log(`    ${route.padEnd(15)} ${String(s.status).padEnd(3)} ${String(s.body.length).padStart(6)} b  bust ${bust.padEnd(9)} ${s.redirect ? `307->${s.redirect} ` : ''}${headerLine(s)}`);
  }
  fails = fails.concat(verdictFor(live, artifact).map((f) => ({ host, ...f })));
}
if (JSON_OUT) console.log(JSON.stringify({ deployDate: DEPLOY_DATE, findings: fails }, null, 2));
for (const f of fails) console.log(`  FAIL ${f.rule} @ ${f.host} - ${f.detail}`);
if (!fails.length) console.log(`  PASS: ${hosts.join(', ')} serve the artifact this build wrote, on every route, with the build's own assets and no stale stamp.`);
process.exit(fails.length ? 1 : 0);
