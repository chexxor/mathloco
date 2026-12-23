#!/usr/bin/env node
// check-proof-line: the / hero's proof line must carry only figures the committed snapshot
// (data/meetup-proof.json) proves. Rule 0 in gate form (D678):
//   a figure the snapshot does not prove must not paint - a failed fetch omits it, never
//   defaults it; a proven figure that the line paints must paint;
//   the snapshot's `fetchedAt` rides the line in data-fetched so a reader can date it;
//   the line is one surface - a proof figure painted outside the cluster is drift;
//   and the member count, fetched and dated as it is, paints NOWHERE: D265
//   (check:rsvp-page rule 8) forbids a headcount reaching a page, and its selftest plants
//   "N members" prose as the failure. The count is a fetched fact this round records, not one
//   it paints; if the operator ever rules to paint it, that ruling, this gate and
//   check:rsvp-page change in the same commit.
//
// The one named exemption (round 21 §1, letter 2026-12-17): the FOOTER tenure slot. §1 rules
// BOTH the proof line's "meeting since 2019" AND the footer's "Meeting since 2019." (its
// Footer row), and the tenure is a static `src/content.json` slot (pastLine), not a fetched
// figure - so the single-surface rule, which governs the fetched proof line, does not reach
// it. The slot carries the `data-proof-tenure` handle (Footer.astro) and ONLY the founding-
// year figure inside that handle is exempted: a rating or any other proof figure painted
// inside the handle is still drift. The fetched figure keeps its one home in the cluster.
//
// The check is markup-shaped on purpose: the hero's proof cluster is static markup bound to
// the snapshot at build time, so the shipped HTML is the only evidence. `/` is a Worker route
// (ADR-0012), so the page is read through design/emitted-routes' resolver - the render snapshot
// in .design/rendered/, refused if its stamp predates the artifact - exactly as the copy gates
// read it. Figures are matched against RAW bytes: design/copy-reading's norm() folds every
// integer to <n>, so a normed string can never prove a figure (D678's trap, registered).
//
// This gate is deliberately OUTSIDE every set this round: D678 leaves joining `verify` to the
// operator's next round, governed by the add-a-gate skill. It rides the round as a named
// instrument - run by hand, red-before/green-after proven - not as CI enforcement.
//
// Usage: node scripts/check-proof-line.mjs [--dist <dir>]
//        node scripts/check-proof-line.mjs --selftest
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageFileFor } from '../design/dist-pages.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');

// The cluster is the one home of the proof figures. It is located by its data-proof-line
// handle - a structural handle is a data attribute everywhere else in this tree, and a class no
// stylesheet generates is a defect check:classes names - and it is a <div> (not a <span>) so
// the figure-carrying <span>s nested inside it do not end the match early: the non-greedy walk
// stops at the first </div>, and no <div> nests inside the cluster.
const CLUSTER_RE = /<div[^>]*data-proof-line[^>]*>[\s\S]*?<\/div>/;
// A proof figure in any shape the line (or a defect) can print it in: the two figures the line
// paints. The member count has its own pattern below, because the line never prints it.
const FIGURE_RE = /(rated\s*[\d.]+|meeting since\s*\d{4})/gi;
const MEMBERS_RE = /\d+\s*members/gi;
// The exempted surface: the footer tenure slot (round 21 §1). A <p> with no nested <p>, the
// non-greedy walk stops at the first </p> - the same shape argument the cluster regex makes.
const TENURE_RE = /<p[^>]*data-proof-tenure[^>]*>[\s\S]*?<\/p>/g;
// Only the founding-year figure is exempted inside the handle; a rating painted there is drift.
const FOUNDING_RE = /meeting since\s*\d{4}/gi;
// Neutralise the exempted figures so a later matchAll(FIGURE_RE) cannot see them. matchAll
// clones the regex and String.replace with /g resets lastIndex, so the module-level /g regexes
// are safe to reuse.
const stripTenure = (html) => html.replace(TENURE_RE, (region) => region.replace(FOUNDING_RE, 'tenure'));

const figureOk = (f) => f && f.ok === true && f.value != null;

/** The verdict, pure: findings for a given page + snapshot. Kept module-private - the selftest
 *  and main both live in this file, and nothing imports it (a sibling gate's `verdict` export is
 *  its own; re-exporting the same name here is the collision the linter names). */
function verdict(html, snap) {
  const findings = [];
  const cluster = CLUSTER_RE.exec(html);
  const healthy = !!(snap && snap.fetchedAt && figureOk(snap.rating) && figureOk(snap.ratingsCount) && figureOk(snap.founded));

  // D265 holds on every branch: the member count paints nowhere, healthy snapshot or not.
  for (const m of html.matchAll(MEMBERS_RE)) {
    findings.push(`the member count "${m[0]}" paints on / - the snapshot ${snap && snap.members && snap.members.ok ? 'proves' : 'does not prove'} it either way, and D265 (check:rsvp-page rule 8) keeps a headcount off the page`);
  }

  if (!healthy) {
    // Tombstoned, partial, or absent snapshot: the line omits ENTIRELY (the reader returns
    // null unless both painted figures and the date are present, D678). The footer tenure is
    // static copy and paints on a tombstone day too (§1 rules it unconditionally), so it is
    // exempted here as everywhere.
    if (cluster) {
      findings.push('the snapshot is a tombstone (or proves no painted figure) but a proof line still paints on /');
    } else {
      for (const m of stripTenure(html).matchAll(FIGURE_RE)) findings.push(`proof figure "${m[0]}" painted with a snapshot that cannot prove it`);
    }
    return findings;
  }

  if (!cluster) {
    // Review 2026-12-21 #2: the cluster now paints whenever the snapshot is healthy, zero state
    // included (the with-date-only guard was removed), so a missing cluster on a healthy snapshot
    // is a finding on every state.
    findings.push('the snapshot proves the rating and the founding year but no proof line paints on /');
    return findings;
  }

  const clusterHtml = cluster[0];
  // Inner bytes only, so the wrapper's data-fetched date can never stand in for a figure.
  const inner = clusterHtml.replace(/^<div[^>]*>/, '').replace(/<\/div>$/, '');

  // 1. Every painted figure the snapshot proves paints (raw bytes - norm() would fold 4.9 to
  //    <n> and prove nothing). The member count is not in this list: D265 keeps it off the page.
  for (const key of ['rating', 'ratingsCount', 'founded']) {
    const expected = String(snap[key].value);
    if (!inner.includes(expected)) {
      findings.push(`${key} "${expected}" is proven by the snapshot but does not paint on the line`);
    }
  }

  // 2. The line is dated: at least one data-fetched, and every one equals the snapshot's date.
  const fetched = [...clusterHtml.matchAll(/data-fetched="([^"]*)"/g)].map((m) => m[1]);
  if (!fetched.length) {
    findings.push('proof cluster carries no data-fetched - the line is undated');
  }
  for (const f of new Set(fetched)) {
    if (f !== snap.fetchedAt) {
      findings.push(`data-fetched "${f}" does not match the snapshot's fetchedAt "${snap.fetchedAt}"`);
    }
  }

  // 3. Single surface: no proof figure paints anywhere else on the page - except the founding
  //    year inside the footer tenure slot (§1's named exemption; see the header).
  const rest = stripTenure(html.replace(clusterHtml, ''));
  for (const m of rest.matchAll(FIGURE_RE)) {
    findings.push(`proof figure "${m[0]}" painted outside the proof cluster`);
  }

  return findings;
}

// -------------------------------------------------------------------------------- selftest

// Plantings + clean controls, offline (add-a-gate anatomy). The cluster fixture mirrors the
// markup HeroSection.astro ships; the page fixture wraps it in nav/footer so the single-surface
// rule has somewhere to look. Nothing here touches the network or the real tree.
function selftest() {
  const healthy = {
    fetchedAt: '2026-12-17',
    members: { ok: true, value: 286 },
    rating: { ok: true, value: '4.9' },
    ratingsCount: { ok: true, value: 60 },
    founded: { ok: true, value: '2019' },
  };
  const tomb = {
    fetchedAt: null,
    members: { ok: false, value: null },
    rating: { ok: false, value: null },
    founded: { ok: false, value: null },
  };
  const cluster = (o = {}) => {
    const d = o.date ?? '2026-12-17';
    const r = o.rating ?? 'rated 4.9';
    const rc = o.ratingsCount ?? '60 ratings';
    const f = o.founded ?? 'meeting since 2019';
    const attrs = ' data-proof-line';
    const sd = o.undated ? '' : ` data-fetched="${d}"`;
    const cls = 'mt-4 max-w-(--layout-measure) text-body text-ink-2 font-body [&_p+p]:mt-4';
    const members = o.members ? `<p><span${sd}>${o.members} members</span> on Meetup.</p>` : '';
    return `<div${attrs} class="${cls}">${members}<p>We are <span${sd}>${r}</span> on Meetup, with <span${sd}>${rc}</span>, and have been <span${sd}>${f}</span>.</p><p>We are a group of people interested in socializing around logic, games, and solving problems, and anyone is welcome to join.</p><p>Ask Alex Berg in the club's chat before you turn up.</p></div>`;
  };
  const page = (body) => `<html><body><nav><a href="/dates">Dates</a></nav>${body}<footer>The club's chat.<p class="mt-1 text-micro" data-proof-tenure>Meeting since 2019.</p></footer></body></html>`;
  // The fixture footer now mirrors the real tree's §1 tenure slot, so every clean control
  // proves the exemption and every outside-the-cluster planting still has somewhere to look.

  let cases = 0, wrong = 0;
  const check = (name, findings, want, re) => {
    cases++;
    const joined = findings.join(' | ');
    const pass = findings.length === want && (!re || re.test(joined));
    if (!pass) wrong++;
    console.log(`  ${pass ? 'PASS' : 'FAIL'} ${name} -> ${findings.length} finding(s)${findings.length ? `: ${findings[0]}` : ''}`);
  };

  check('clean control: healthy snapshot + the shipped cluster', verdict(page(cluster()), healthy), 0);
  check('clean control: tombstone + a page with no cluster', verdict(page('<p>The club meets around a table.</p>'), tomb), 0);
  check('planting: healthy snapshot, no cluster paints', verdict(page('<p>nothing here</p>'), healthy), 1, /no proof line paints/);
  check('planting: healthy snapshot, zero-state page paints no cluster (review 2026-12-21 #2)', verdict(page('<div data-surface="no-next-meeting"><p>No date is set yet.</p></div>'), healthy), 1, /no proof line paints/);
  check('clean control: healthy snapshot, zero-state page paints the cluster', verdict(page(`<div data-surface="no-next-meeting"><p>No date is set yet.</p></div>${cluster()}`), healthy), 0);
  check('planting: a proven figure does not paint', verdict(page(cluster({ rating: 'rated' })), healthy), 1, /does not paint on the line/);
  check('planting: the ratings count does not paint (third cell, critic round-29 item 3)', verdict(page(cluster({ ratingsCount: 'ratings' })), healthy), 1, /ratingsCount .* does not paint on the line/);
  check('planting: a defaulted ratings count (line says 61, snapshot proves 60)', verdict(page(cluster({ ratingsCount: '61 ratings' })), healthy), 1, /ratingsCount .* does not paint on the line/);
  check('planting: a defaulted figure (line says rated 5.0, snapshot proves 4.9)', verdict(page(cluster({ rating: 'rated 5.0' })), healthy), 1, /does not paint on the line/);
  check('planting: data-fetched stale against the snapshot', verdict(page(cluster({ date: '2026-12-16' })), healthy), 1, /does not match the snapshot's fetchedAt/);
  check('planting: undated cluster', verdict(page(cluster({ undated: true })), healthy), 1, /no data-fetched|undated/);
  check('planting: a proof figure outside the cluster', verdict(page(`${cluster()}<p>rated 5.0 elsewhere</p>`), healthy), 1, /outside the proof cluster/);
  check('planting: tombstone but the cluster still paints', verdict(page(cluster()), tomb), 1, /tombstone .* still paints/);
  check('planting: tombstone, no cluster, a stray figure', verdict(page('<p>rated 9.9 strong</p>'), tomb), 1, /cannot prove it/);
  check('planting: the member count painted inside the cluster (D265)', verdict(page(cluster({ members: '286' })), healthy), 1, /member count .* paints on \//);
  check('planting: the member count painted outside the cluster (D265)', verdict(page(`${cluster()}<p>286 members strong</p>`), healthy), 1, /member count .* paints on \//);
  // Cases 1-2 above are the exemption's canaries now that the fixture footer carries the §1
  // tenure slot: a broken exemption makes case 1 fire "outside the proof cluster". These two
  // plantings are the new detections the exemption must NOT swallow.
  check('planting: a founding figure outside the cluster AND outside the tenure handle', verdict(page(`${cluster()}<p>meeting since 2018 too</p>`), healthy), 1, /outside the proof cluster/);
  check('planting: a rating inside the tenure handle is still drift (only the founding year is exempted)', verdict(page(`${cluster()}<footer><p data-proof-tenure>rated 4.9 and meeting since 2019.</p></footer>`), healthy), 1, /outside the proof cluster/);

  console.log(`check-proof-line --selftest: ${cases} cases, ${wrong} wrong`);
  return wrong ? 1 : 0;
}

// -------------------------------------------------------------------------------- run

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) return selftest();
  const di = args.indexOf('--dist');
  const DIST = di >= 0 ? args[di + 1] : join(ROOT, 'dist', 'client');

  const homeFile = pageFileFor('/', DIST);
  if (!homeFile || !existsSync(homeFile)) {
    console.log('check-proof-line: no fresh render snapshot for / - run `npm run build && npm run render:snapshot` (a stale snapshot is refused, emitted-routes.mjs)');
    return 1;
  }
  const html = readFileSync(homeFile, 'utf8');

  let snap = null;
  try { snap = JSON.parse(readFileSync(join(ROOT, 'data', 'meetup-proof.json'), 'utf8')); } catch { /* absent or corrupt reads as a failed fetch */ }

  const findings = verdict(html, snap);
  if (findings.length) {
    console.log(`check-proof-line: ${findings.length} defect(s)`);
    for (const f of findings) console.log(`  - ${f}`);
    return 1;
  }
  console.log(`check-proof-line: proof line carries only snapshot-proven figures (rated ${snap.rating.value}, ${snap.ratingsCount.value} ratings, meeting since ${snap.founded.value}), data-fetched ${snap.fetchedAt}, single surface; member count ${snap.members && snap.members.ok ? snap.members.value : 'unproven'} fetched and kept off the page (D265)`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main());
}