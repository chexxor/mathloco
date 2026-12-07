#!/usr/bin/env node
// MS29 - the free-online-events candidate read, in one command.
//
// Why (S044, D334): `docs/spec/source-contract.md` §4b carries a verdict per publisher against four
// questions - does it name upcoming events, does it say free, does it say online, is it machine-readable
// under its own terms. Those numbers were read once, by hand, on 2026-11-15, and a row that cannot be
// re-measured is a row that quietly goes stale while the doc keeps quoting it.
//
// The rawest material is the wire, not the search results: every figure this prints comes from a request
// made by this seat, in this run. Two instruments are named per row so a reader can tell what was actually
// answered:
//   DNS  - `https://dns.google/resolve?name=<host>&type=A` (public resolver, `Status 3` = NXDOMAIN).
//          A host that fails to resolve *here* is not the same thing as a host that does not exist, and
//          the 2026-11-15 row said "unreachable from this seat" for six hosts the public registry says
//          have no record at all. That is the defect this probe closes.
//   HTTP - Node's own `fetch`, redirects followed, UA as below. Each feed path is asked separately.
//
// It is a probe, not a gate: it prints and exits 0 whatever it finds, because the verdict in the contract
// table is the operator's (the surface and the vocabulary stay escalated). Writes
// `design/publisher-candidates.json` (tracked) so the doc's numbers are re-derivable.
//
//   node design/publisher-candidates.mjs                    all candidates
//   node design/publisher-candidates.mjs --only cse.umn.edu  a subset, by host substring
//   node design/publisher-candidates.mjs --quiet             machine record only, no table
//   node design/publisher-candidates.mjs --show-free         print the sentences that earned each `free`

const UA = process.env.PUBLISHER_UA || 'Mozilla/5.0 (X11; Linux; Firefox 149)';
const TIMEOUT_MS = 15000;
const OUT_TRACKED = 'design/publisher-candidates.json';
// A `--only` run writes gitignored scratch, never the tracked record: the doc's stamps point at the
// full 30-candidate artifact, and a subset run that overwrote it would leave every stamp in
// `docs/spec/source-contract.md` §4b citing a file that no longer contains the row it quotes
// (@caught 2026-12-07 while testing `--only momath.org`).
const OUT_SUBSET = '.design/publisher-candidates-subset.json';

// feedPaths is the wire each publisher would have to offer to be readable: an ICS or an event RSS.
// A path that answers 200 with HTML is recorded as such - a soft 404 is not a feed.
const CANDIDATES = [
  { name: 'MoMath calendar', url: 'https://momath.org/calendar/', feedPaths: ['/calendar/ics/', '/calendar/feed/', '/feed/', '/events/ics/', '/calendar/?ical=1'] },
  { name: 'MoMath Volumes', url: 'https://momath.org/volumes/', feedPaths: ['/volumes/feed/', '/volumes/ics/'] },
  { name: 'NYAS events calendar', url: 'https://nyas.org/events-calendar/', feedPaths: ['/events/feed/', '/events-calendar/feed/', '/events/?feed=ics', '/sitemap.rss'] },
  { name: 'Julia Computing events', url: 'https://juliacomputing.com/events/', feedPaths: ['/events/feed/', '/events/rss/', '/feed/', '/events.ics'] },
  { name: 'Eventbrite Minneapolis math', url: 'https://www.eventbrite.com/d/united-states--minneapolis/math--events/', feedPaths: ['/d/united-states--minneapolis/math--events/ics/', '/rss/'] },
  { name: 'AMS meetings', url: 'https://www.ams.org/meetings/', feedPaths: ['/meetings/rss.xml', '/rss.xml'] },
  { name: 'Joint Mathematics Meetings', url: 'https://jointmathematicsmeetings.org/', feedPaths: ['/jmm-api/meetings', '/meetings/ics'] },
  { name: 'Meetup Twin Cities Math Users', url: 'https://www.meetup.com/twin-cities-math-users-group/events/', feedPaths: ['/events/all/upcoming-ics/', '/events/ics/', '/events/rss/'] },
  { name: 'Mathcamp', url: 'https://www.mathcamp.org/2026/', feedPaths: ['/feed/', '/events/ics/'] },
  { name: 'JuliaCon', url: 'https://juliacon.org/2026/', feedPaths: ['/feed/', '/events.ics'] },
  { name: 'MTM-Akademie (name collision)', url: 'https://www.mtm.org/events/', feedPaths: ['/events/ics/', '/feed/'] },
  { name: 'Symbolic Logic group', url: 'https://symboliclogic.org/events/', feedPaths: ['/events/feed/', '/feed/'] },
  { name: 'Gresham lectures', url: 'https://www.greshams.com/lectures/', feedPaths: ['/lectures/feed/', '/feed/'] },
  { name: 'AMS (asl.org)', url: 'https://www.asl.org/events', feedPaths: ['/events/feed/', '/rss.xml'] },
  // The six hosts the 2026-11-15 row recorded as "unreachable from this seat". They are here so the
  // probe answers the question the row leaves open: does the domain exist anywhere?
  { name: 'submap.cc', url: 'https://submap.cc/', feedPaths: [] },
  { name: 'mathseminars.net', url: 'https://mathseminars.net/', feedPaths: [] },
  { name: 'jointmathematics.com', url: 'https://jointmathematics.com/', feedPaths: [] },
  { name: 'mathgoverschool.org', url: 'https://mathgoverschool.org/', feedPaths: [] },
  { name: 'mtcmath.org', url: 'https://mtcmath.org/', feedPaths: [] },
  { name: 'mathematicalseminars.com', url: 'https://mathematicalseminars.com/', feedPaths: [] },
  // The local-and-online question (MS29 owed half): the University of Minnesota, Minneapolis.
  { name: 'UMN School of Math upcoming events', url: 'https://cse.umn.edu/math/upcoming-events-0', feedPaths: ['/math/upcoming-events-0/rss', '/rss', '/feed'] },
  { name: 'UMN IMA upcoming events', url: 'https://cse.umn.edu/ima/upcoming-events', feedPaths: ['/ima/upcoming-events/rss', '/rss', '/feed'] },
  { name: 'UMN public lectures', url: 'https://cse.umn.edu/math/public-lectures', feedPaths: ['/math/public-lectures/rss', '/rss'] },
  { name: 'UMN IMA data science seminar', url: 'https://cse.umn.edu/ima/data-science-seminars', feedPaths: ['/ima/data-science-seminars/rss', '/rss'] },
  { name: 'MCTM events (Minnesota Council of Teachers of Mathematics)', url: 'https://mctm.org/events/', feedPaths: ['/events/rss', '/rss.xml', '/events/feed'] },
  { name: 'JuliaHub events (the host Julia Computing links to)', url: 'https://juliahub.com/events', feedPaths: ['/events/feed', '/feed', '/events.ics'] },
  // The six dead names have near neighbours. They are measured too, because "the operator's list contains a
  // name that does not exist" is only half the finding - the other half is whether the publisher meant is
  // reachable under a spelling close enough that a future session would be tempted to wire it.
  { name: 'submap.com (near neighbour of submap.cc)', url: 'https://submap.com/', feedPaths: [] },
  { name: 'submap.net (near neighbour of submap.cc)', url: 'https://submap.net/', feedPaths: [] },
  { name: 'mathseminars.org (near neighbour of mathseminars.net)', url: 'https://mathseminars.org/', feedPaths: [] },
  { name: 'mathseminars.com (near neighbour of mathseminars.net)', url: 'https://mathseminars.com/', feedPaths: [] },
];

const MONTHS = /\b(Jan|Feb|Mar|Apr|May|June|July|Aug|Sept|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+\d{1,2},?\s+20\d\d\b/g;
// Some publishers print a bare `December 1` with no year, so the dated-row count alone cannot prove a page
// has no date on it. `dateLines` keeps the sentences so the doc quotes them instead of asserting them.
const MONTH_LOOSE = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Sept|Sep|Oct|Nov|Dec)\.?\s+\d{1,2}\b/i;
const ONLINE = /\b(online|virtual|zoom|webinar|remote|hybrid|livestream|live stream)\b/gi;
const FREE = /\b(free|no charge|no cost|free of charge|open to the public)\b/gi;
// Literal markers, counted by string split rather than regex. `\bFree!\b` matches nothing: a word
// boundary after `!` needs a word character to follow it, so a regex counts "Free!" as 0 while MoMath's
// calendar page says it 12 times (@caught 2026-12-07). A verdict that quotes a marker has to count the marker.
const MARKERS = ['Free!', 'Free with general admission', 'Free for Members', 'Free for Everyone', '( online )', '( in person )', 'Eastern Time Zone'];

function hostOf(url) {
  return url.split('/')[2];
}

async function get(url, extraHeaders = {}) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': UA, Accept: 'text/html,application/json,application/rss+xml,application/ics+xml,*/*', ...extraHeaders }, signal: controller.signal });
    const body = await r.text();
    return { ok: true, status: r.status, bytes: body.length, type: r.headers.get('content-type') || '', finalUrl: r.url, body };
  } catch (e) {
    const kind = e.name === 'AbortError' ? 'timeout' : (e.cause && e.cause.code) || e.code || String(e.message).split(':')[0];
    return { ok: false, error: kind, message: String(e.message) };
  } finally {
    clearTimeout(t);
  }
}

// Two independent public resolvers, because "the host does not exist" is a stronger claim than "this rig
// could not reach it", and one resolver is not enough to make it.
async function dns(host) {
  const resolvers = [
    { name: 'dns.google', url: `https://dns.google/resolve?name=${encodeURIComponent(host)}&type=A` },
    { name: 'cloudflare-dns', url: `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A` },
  ];
  const answers = [];
  for (const r of resolvers) {
    // Both DoH endpoints answer JSON only when asked for it: Cloudflare returns 400 to a browser Accept
    // header (@caught 2026-12-07), which would record a resolver as silent rather than answering.
    const got = await get(r.url, { Accept: 'application/dns-json' });
    let j = {};
    if (got.ok) { try { j = JSON.parse(got.body); } catch { /* a non-JSON answer records status null, never "no host" */ } }
    answers.push({ resolver: r.name, status: got.ok ? j.Status : null, error: got.error || null, answer: (j.Answer || []).map(a => a.data) });
  }
  const resolved = answers.flatMap(a => a.answer).filter(Boolean);
  return {
    instrument: answers.map(a => a.resolver).join(' + '),
    answers,
    resolved: resolved.length ? resolved : null,
    nx: answers.every(a => a.status === 3),
  };
}

// A `free` column is a claim about a phrase a reader can find, not a word count. The visible text is
// kept line by line so the doc can quote the sentence that earned the verdict instead of the count.
function visible(body) {
  const text = body.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '\n');
  return {
    text,
    lines: text.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l.length > 3),
    flat: text.replace(/\s+/g, ' '),
  };
}

function robotsOf(r) {
  if (!r.ok) return { status: null, error: r.error };
  const disallowed = r.body.split('\n').map(l => l.trim()).filter(l => /^disallow:/i.test(l)).map(l => l.split(':')[1].trim()).filter(v => v && v !== '/');
  // Cap the list: a Finalsite robots file (asl.org) carries hundreds of disallows, and keeping all of them
  // makes the record 76 KB of noise when the only fact needed is whether the paths we would read are open.
  return {
    status: r.status,
    bytes: r.bytes,
    disallowCount: disallowed.length,
    disallowed: disallowed.slice(0, 20),
    eventPathBlocked: disallowed.some(p => /calendar|event|rss|ics|feed/i.test(p)),
  };
}

async function feedsOf(host, paths) {
  const out = [];
  for (const p of paths) {
    const f = await get(`https://${host}${p}`);
    // No slash inside a regex literal: it ends at the next unescaped `/`, so /text/calendar/ parses as
    // /text/ followed by a bare identifier (@caught 2026-12-07 while writing this probe).
    const isIcs = f.ok && (f.body.includes('BEGIN:VCALENDAR') || f.type.includes('calendar') || f.type.includes('ics'));
    const isRss = f.ok && (f.body.includes('<rss') || f.body.includes('<feed'));
    const rows = f.ok ? (f.body.match(/BEGIN:VEVENT/g) || []).length + (f.body.match(/<item>/g) || []).length : 0;
    out.push({ path: p, status: f.status || null, bytes: f.bytes || 0, type: f.type || '', feed: isIcs || isRss, eventRows: rows, error: f.error || null });
  }
  return out;
}

async function readCandidate(c) {
  const host = hostOf(c.url);
  const d = await dns(host);
  const missing = d.nx || d.resolved === null;
  const page = missing ? { ok: false, error: 'not fetched: no A record at the public resolver' } : await get(c.url);
  const robots = missing ? { ok: false, error: 'not fetched: no A record at the public resolver' } : await get(`https://${host}/robots.txt`);
  const feeds = page.ok ? await feedsOf(host, c.feedPaths) : [];
  const v = page.ok ? visible(page.body) : { text: '', lines: [], flat: '' };
  return {
    name: c.name, url: c.url, host,
    dns: d,
    page: page.ok ? { status: page.status, bytes: page.bytes, finalUrl: page.finalUrl, soft404: page.status === 404 && page.bytes > 2000 } : { error: page.error, message: page.message },
    markers: page.ok ? MARKERS.reduce((a, m) => { a[m] = v.flat.split(m).length - 1; return a; }, {}) : {},
    datedRows: (v.text.match(MONTHS) || []).length,
    dateLines: v.lines.filter(l => MONTH_LOOSE.test(l)).slice(0, 6),
    free: (v.text.match(FREE) || []).length,
    prices: (v.flat.match(/\$\d+/g) || []).slice(0, 10),
    freeLines: v.lines.filter(l => FREE.test(l)).slice(0, 8),
    online: (v.text.match(ONLINE) || []).length,
    robots: robotsOf(robots),
    feeds,
  };
}

function printRow(r) {
  const up = r.page.status ? `${r.page.status}/${r.page.bytes}B${r.page.soft404 ? ' soft-404' : ''}` : `FAIL(${r.page.error})`;
  const feed = r.feeds.filter(f => f.feed && f.eventRows > 0).map(f => `${f.path} ${f.eventRows} rows (${f.type || 'no content-type'})`).join(', ') || 'none';
  const dns = r.dns.nx ? 'NXDOMAIN at both resolvers' : r.dns.resolved ? r.dns.resolved.join(',') : r.dns.error || 'resolver silent';
  console.log(`${r.name.padEnd(34)} dns=${dns}  page=${up}  free=${r.free}  online=${r.online}  dated=${r.datedRows}  feeds: ${feed}`);
  if (process.argv.includes('--show-free')) {
    for (const l of r.freeLines) console.log(`   free-line: ${l.slice(0, 160)}`);
    const mk = Object.entries(r.markers || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k} x${v}`).join(', ');
    if (mk) console.log(`   markers: ${mk}`);
  }
}

async function main() {
  const only = process.argv.findIndex(a => a === '--only');
  const quiet = process.argv.includes('--quiet');
  const needle = only >= 0 ? process.argv[only + 1] : null;
  // CANDIDATES rows carry no `host` field (it is derived in readCandidate), so filtering on `c.host`
  // threw here @caught 2026-12-07; `hostOf(c.url)` is the same host the probe asks DNS about.
  const list = needle ? CANDIDATES.filter(c => hostOf(c.url).includes(needle) || c.name.toLowerCase().includes(needle.toLowerCase())) : CANDIDATES;
  if (only >= 0 && list.length === 0) { console.error(`--only ${needle}: no candidate matches; the list is the 30 hosts in this file`); process.exit(1); }
  const out = needle ? OUT_SUBSET : OUT_TRACKED;

  const started = new Date().toISOString();
  const rows = [];
  for (const c of list) {
    const r = await readCandidate(c);
    rows.push(r);
    if (!quiet) printRow(r);
  }

  const record = {
    generatedAt: started,
    instrument: 'design/publisher-candidates.mjs',
    os: process.platform,
    node: process.version,
    ua: UA,
    criteria: ['upcoming dated rows', 'free', 'online', 'machine-readable feed', 'robots.txt terms'],
    dnsInstrument: 'dns.google/resolve + cloudflare-dns.com/dns-query (public DoH, Status 3 = NXDOMAIN)',
    filter: needle || null,
    candidates: rows,
  };
  const { writeFileSync } = await import('node:fs');
  writeFileSync(out, JSON.stringify(record, null, 2) + '\n');
  console.log(`\n${rows.length} candidates read at ${started} -> ${out}${needle ? '  (subset: the tracked record is not touched)' : ''}`);
}

main().catch(e => { console.error('probe failed:', e.message); process.exit(1); });
