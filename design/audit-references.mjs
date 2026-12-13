#!/usr/bin/env node
// audit-references.mjs — what cites a design file, and is it worth keeping?
//
// This is the tool that answers "should this stay in the repo?" with a reference graph instead of a
// guess. It walks every source, doc and note in the project and counts how many *other* files name
// each design path literally, then splits those into:
//   code  - package.json scripts, scripts/*, or another design tool (the file is an input to a run)
//   docs  - DESIGN.md, .notes/*, skills, records (the file is the citation behind a claim)
// A file with code>0 is load-bearing: moving or deleting it breaks a gate. A file with docs>0 is
// evidence: a number or a decision in DESIGN.md / DECISIONS.md points at it. A file with neither is
// unreferenced - either promote it (give it a header and a doc that cites it) or stop tracking it.
//
//   node design/audit-references.mjs            # tracked files under design/ and .design/
//   node design/audit-references.mjs -v         # show up to 8 citing files per row
//   node design/audit-references.mjs --scratch  # include gitignored scratch in .design/
//   node design/audit-references.mjs --json     # dump the rows to .design/tmp-audit.json
//   node design/audit-references.mjs --stale    # only: path literals in any doc that resolve to nothing
//
// --stale is the one to run after any rename: a doc that cites a path which no longer exists is a
// pointer a future session will follow into a wall. Path literals named *because* they are gone, or
// that were never paths, are listed in KNOWN_GONE with the reason — this is meant to be a gate, so it
// may not shrug at anything else. Scratch files never count as citable sources unless --scratch is set.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', 'dist', '.git', '.pi', '.svelte-kit', 'npm-cache', '.wrangler']);
const walk = (d, out = []) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};

const scratch = process.argv.includes('--scratch');
const staleOnly = process.argv.includes('--stale');
// git tells us which .design/ files are evidence rather than scratch; in --stale mode we don't need it,
// so a checkout without git (or without .design/ at all) still runs the check.
let tracked = [];
if (!staleOnly || process.argv.includes('-v')) {
  try { tracked = execSync('git ls-files design .design', { encoding: 'utf8' }).trim().split('\n').filter(Boolean); } catch { tracked = walk('design'); }
}
const subjects = (scratch ? walk('design').concat(existsSync('.design') ? walk('.design') : []) : tracked).filter((f) => statSync(f).size > 0);

// `docs/` is in the roots because the stage-gate artifacts (G2-G5) live there and code cites them by path.
// Before MS12 the `docs/` literal in PLAN.md and in src/lib/rsvp.mjs was invisible to this gate: a broken
// pointer into a wall is exactly what --stale exists to catch (D268).
// `.notes/runbooks` joins the alternation on 2026-11-20 (MS40 P2, D456): that home MOVED to `docs/howto/`, so a
// tracked file naming a file inside it is a pointer into a wall. It was invisible before because no root started
// with `.notes`, which is why 15 tracked files could still cite the old home years after the last write.
const ROOTS = ['package.json', 'DESIGN.md', 'AGENTS.md', 'README.md', 'docs', 'src', 'scripts', '.agents', '.notes', 'design', '.design', '.github'];
const textExt = /\.(m?js|ts|tsx|json|md|astro|svelte|sh|css|py|yml|txt)$/;
// Scratch is not a citable source. `.design/` is scratch by rule (design/README.md), and the harness
// writes `.probe-shot-*` / `.measured-*` / `rendered-*` next to whatever it probes. A scratch log that
// happened to record a failing command line turned this gate red by quoting a path that never existed —
// the gate judges tracked, durable text, and `--scratch` opts the rest back in.
const scratchFile = (f) => f.startsWith('.design/') || /(^|[\\/])(\.probe-shot-|\.measured-|rendered-)/.test(f);
const sources = ROOTS.filter(existsSync)
  .flatMap((r) => (statSync(r).isDirectory() ? walk(r) : [r]))
  .filter((f) => textExt.test(f))
  .map((f) => [f, (() => { try { return readFileSync(f, 'utf8'); } catch { return ''; } })()])
  .filter(([f, t]) => t && (scratch || !scratchFile(f)));

// every path literal that looks like a repo path, so --stale can resolve it
const PATHRE = /['"`]((?:design|\.design|docs|src|scripts|public|\.notes\/runbooks)\/[A-Za-z0-9._/-]*[A-Za-z0-9])['"`]/g;

const KNOWN_GONE = {
  'scripts/cf-workers-shim.mjs': 'deleted 2026-12-08 in the stray-0 rounds lint half (**S216**, **D612**): the round migrated `scripts/render-snapshot.mjs` off `module.register()` — which needed a separate loader module — to `module.registerHooks()`, because the Node types deprecate `register()`; the six rendered routes are byte-identical through the new hook path @measured 2026-12-08. The comment in `render-snapshot.mjs` names it in the past tense — the citation IS the record of the move, same class as the events-harvest entries below',
  'design/decision-audit.mjs': 'DESIGN.md cites it as the probe written in a session that never committed it; the citation IS the lesson',
  // The runbook home moved to `docs/howto/` on 2026-11-20 (MS40 P2, D456), and every live citation - AGENTS.md, the
  // astro skill, ci.yml, .gitignore, the two live probes, a design record and ADR 0001 - was moved in that commit.
  // These two are DATED LETTERS, and a letter is a record: its citation is what someone read on that date, so the
  // pointer stays and the bridge is the provenance line at the top of the file it means. A NEW tracked file naming
  // any other `.notes/runbooks/...` path still goes red: that is the class this PATHRE root was added to catch.
  '.notes/runbooks/domain-cutover-matheapolis.md': 'moved to docs/howto/domain-cutover-matheapolis.md on 2026-11-20 (MS40 P2, D456); cited by the dated letter docs/reply-to-the-design-read-2026-11-14b.md, which is a record of what that read was working from, not a live input',
  '.notes/runbooks/staging-branch-preview.md': 'moved to docs/howto/staging-branch-preview.md on 2026-11-20 (MS40 P2, D456); cited by the dated letter docs/reply-to-the-communication-review-round-7-2026-11-18.md, same shape as the entry above',
  'design/ratify-tokens': 'a branch name recorded in design/state.json, not a path',
  'src/assets/math-group-image.jpg': 'deleted in apply 4h (D120); scripts/make-social-share.mjs names it as the provenance of the crop geometry',
  'src/consts.ts': 'named in dated evidence (records/0010, token-plan.md); the section flags now live in src/config.json',
  'src/pages/schedule.astro': 'renamed to src/pages/dates.astro on 2026-11-16 (D373, the round-5 read\u2019s Batch D: the nav label, the exit-band label, the <title> stem and the page\u2019s own h1 all said Dates while the URL said schedule). Cited as history, not as a live input, by design/grill/round16/report.json (the round-16 specimen measurement, a record) and by the dated provenance comments in src/components/Navigation.astro and src/components/Schedule.astro, each of which now also carries the D373 line naming the move',
  'src/assets/photos/event-2026-12-05-matheapolis-bimonthly-social.png': 'cited by a dated letter (docs/reply-to-the-design-read-2026-11-14.md, 2026-11-14) that ran a metadata probe on the file and reported what it found there. R7\u2019s sweep of 2026-11-16 (D359) deleted the seven mirrored event PNGs, which is what made the letter\u2019s probe unverifiable from that seat rather than wrong. The letter is a record, not a live tool: the probe it ran is quoted in src/assets/photos/README.md, whose provenance table is what a future mirror re-verifies against.',
  'design/grill/round6/round-6_html-375.json': 'design/decisions.json recorded this before the harness named outputs grill_round_6_html-375.json',
  'design/grill/navfit/D100.md': 'a specimen note that went missing mid-session; DECISIONS names it while recording that it is gone',
  'src/components/UpcomingMeetups.astro': 'deleted 2026-11-03 — invented events behind a false flag; real schedule work wrote src/components/Schedule.astro instead of enabling it. Cited by dated evidence (design/drift.json, the phase-1 measurement) and one-shot history (design/apply-batch1.mjs), which are records, not live tooling',
  'src/components/PastEvents.astro': 'deleted 2026-11-03 — the empty stub (records/0010 named it as the original justification for the empty-state grammar, which now has a live component to apply it). Same dated-evidence citations as above',
  'src/components/icons/Checkmark.astro': 'deleted 2026-11-03 — its only users were the six benefit cards in src/components/WhyJoinUs.astro, whose copy the operator retired as claims the club never made (design/records/0018-*). It painted text-ink-2, so it was never a colour source either. Cited by dated evidence (design/drift.json) and by that record',
  'src/components/icons/Instagram.astro': 'deleted 2026-11-14 (D316 round) — no file in src/ ever imported it, so it shipped nothing; the join paths are named in words in the exit band and the platform glyphs that do ship live in src/lib/platform-marks.mjs. Cited by dated evidence (design/drift.json, design/grill/round16/report.json, design/state.json) and one-shot history (design/apply-batch1.mjs), which are records, not live tooling',
  'src/components/icons/Linkedin.astro': 'deleted 2026-11-14 (D316 round) — same as Instagram.astro: never imported, shipped nothing; the round-4 apply list and the round-16 report record that it existed',
  'src/components/icons/Medium.astro': 'deleted 2026-11-14 (D316 round) — same as Instagram.astro: never imported, shipped nothing',
  'src/components/icons/Twitter.astro': 'deleted 2026-11-14 (D316 round) — same as Instagram.astro: never imported, shipped nothing',
  'src/components/JoinCommunity.astro': 'deleted 2026-11-07 (D228) — its content did not die, it moved: its heading ("Come once" until the same day\u2019s copy pass retired the theme, D239 — the band is headed "When We Meet" now), "How it works", the PS-3 join media and the two paths out are now the bottom of the compact schedule band in src/components/Schedule.astro, because a date and how you come to it are one question and the landing page was answering them in two bands with two headings. Cited by dated evidence (design/drift.json, the phase-1 measurement) and one-shot history (design/apply-batch2.mjs, design/apply-batch3.mjs), which are records, not live tooling',
  // The four event fetchers, deleted 2026-11-23 under **MS42**/**S092**/**ADR-0010**. Every remaining citation of
  // them is a record of the deletion, not a pointer to run: `docs/adr/0010-*` is the ADR whose whole subject is
  // that these files are gone; `docs/spec/source-contract.md` and `docs/howto/harvest-cron-host.md` name them in
  // the past tense and mark the install snippets void; `docs/reply-to-...round-6...` is a dated letter; and the
  // comments in `src/lib/rsvp.mjs`, `src/lib/event-groups.mjs`, `src/lib/cadence.mjs` and
  // `src/components/SignUpLinks.astro` say what used to supply a fact so a reader knows why the fact is missing
  // now. Deleting those sentences would be the gate destroying the thing it checks. The rule they used to enforce
  // survives in the reader: `MEETUP_URL_SHAPE`/`DISCORD_EVENT_URL_SHAPE` in `src/lib/rsvp.mjs`, and `check:ics`
  // auditing the file that arrives.
  'scripts/events-harvest.mjs': 'deleted 2026-11-23 (**MS42**, **S092**, **ADR-0010**, **D471**) — the fetch moved to `social-event-publisher`, which writes `data/events.json` as one commit (`docs/spec/event-data-handoff.md`). Cited only as the record of that move: the ADR that orders it, the G2 contract\u2019s past-tense sentences, `docs/howto/harvest-cron-host.md` (whose install snippets are marked void in this tree), and provenance comments naming what used to supply a fact',
  'scripts/events-harvest-selftest.mjs': 'deleted 2026-11-23 with the fetcher it planted defects against (**MS42**, **ADR-0010**). The rules it proved (the cancelled-UID guard, byte-identical venue reuse, a TZID declaring the hour, rows never deleted) moved to the writer; this repo keeps the reader\u2019s half, `check:ics:selftest`. Cited by `docs/adr/0010-*` and by the `scripts/gate-run.mjs` comment that records why the step left the set',
  'scripts/meetup-events.mjs': 'deleted 2026-11-23 (**MS42**, **ADR-0010**) — it wrote `data/meetup-events.json`, the per-date Meetup page this site used to paint. The standard carries no per-platform link set, so that fact is a **written change request** (`docs/spec/event-data-handoff.md` §"The change request") rather than a re-scrape. Its shape rule survives as `MEETUP_URL_SHAPE` in `src/lib/rsvp.mjs`, still applied by `openMeetupEvents()` and both rsvp gates',
  'scripts/discord-events.mjs': 'deleted 2026-11-23 (**MS42**, **ADR-0010**) — it wrote `data/discord-events.json` (one row, expired). `DISCORD_EVENT_URL_SHAPE` and the `discord-date` CTA registry row stay, because the code path is live and the club has posted guild events before; the page set it read is now `EVENT_PAGES.discord`, empty until the handoff carries the link set. Cited by a dated letter (2026-11-16) and by `docs/adr/0010-*`',
};

// Paths a run does not need yet, and shapes a skill names before it writes: exempt with a reason.
const PENDING = [
  [/lint\.config\.json$/, 'phase 5 (design-enforce) has not run; that is the config it would write'],
  [/design-lint\.mjs$/, 'phase 5 asset; it lands in scripts/ only when enforce runs'],
  [/^src\/lib\/components\/ui$/, 'no shadcn/ui in this repo; the enforce reference probes for it with `|| ls components/ui`'],
  [/(NNNN|round-N\.|00[0-9]{2}$|-0009$)/, 'a skill template or shorthand for a set of records, not one path'],
  [/^\.design\//, "scratch by rule (design/README.md): `.design/` is gitignored, so a fresh clone - CI, or a first checkout - cannot have it. A literal here names a file a probe writes when it runs, not a tracked artifact"],
  [/^src\/content\.local$/, 'a gitignored directory that exists only while a REVIEW build is planted: scripts/review-render.mjs creates and removes it, and src/lib/content.ts globs the directory (never a filename) precisely because it may not exist'],
  [/^docs\/fixtures/, 'the §Gates row for **G5** named this directory for six weeks and it has never existed in the tree @measured 2026-12-07; the harness `verify` actually runs is `data/fixtures/` + `scripts/check-handoff.mjs`, and the dated records that name the wrong home are the finding, not a live pointer (S206, D601). G3 half retired 2026-12-07: `docs/threat-model.md` now exists, so an exemption for it could never fire (D268)'],
  // The two check-rsvp scripts and SignUpLinks.astro were listed here while MS12 was still unwritten.
  // They exist now, so an exemption would be a dead exemption: an entry that can never fire is how this
  // list rots (D268).
  [/^scripts\/check-cache\.mjs$/, 'the dead pointer the round-7 communication review found and fixed in place (D282, and this very --stale run is what found it): the live script is scripts/check-summary-cache.ts, run as `npm run check:cache`. A doc that names the dead one is recording the defect it corrected, so the citation IS the lesson - same shape as the design/decision-audit.mjs entry below'],
  // D496: scripts/check-probe-paths.mjs proves its detector by planting a spawn literal in a string, and a
  // planting that resolves is not a planting. Its verdict is a pure function - (file, text, exists, candidates) -
  // so the fixture never touches disk: design/roundX.mjs is the synthetic spawner and design/old/... the probe a
  // rename left behind. Narrowed to the two names the file actually uses; a new fixture name here has to be added
  // here, which is the friction that keeps the list from becoming a shrug.
  [/^design\/roundX\.mjs$/, 'in-memory selftest fixture in scripts/check-probe-paths.mjs (D496): the synthetic spawner the detector is planted in; the verdict is pure, so the fixture never lands on disk'],
  [/^design\/old\/[A-Za-z0-9._-]+\.mjs$/, 'in-memory selftest fixture in scripts/check-probe-paths.mjs (D496): the qualified-but-wrong-directory planting - a planting that resolves would prove nothing'],
  [/^docs\/gate-artifact-nobody-wrote\.md$/, 'in-memory selftest fixture in scripts/check-plan.mjs (S206, D601): rule 14 plants a gate artifact that must NOT exist - a planted path that resolved would prove nothing. Same class as the check-probe-paths fixtures above (D496), and the reason this entry is named rather than generalised'],
  [/^src\/components\/Fixture[A-I]\.astro$/, 'in-memory selftest fixture in scripts/check-falsy-render.mjs (S216, D612): the nine plantings for the falsy-guard rules are virtual .astro documents the walker reads from memory, so no file is written; a fixture that resolved would prove nothing (same class as the D496 entries above)'],
  [/^src\/lib\/fake\.mjs$/, 'in-memory selftest fixture in scripts/check-falsy-render.mjs (S216, D612): the scoping planting - a `.length &&` in a .mjs file is a boolean expression, not a paint path, and the gate must stay silent on it; virtual, never written (same class as the D496 entries above)'],
  [/^src\/components\/Ghost\.astro$/, 'in-memory selftest fixture in scripts/check-component-inventory.mjs (round-19): the inventory-missing-component planting invents a component the record has no row for; the file literal only fills the row\u2019s shape, the verdict is pure over (tracked, generated), and a planted path that resolved on disk would prove nothing (same class as the D496 entries above)'],
];
const pending = (p) => PENDING.find(([re]) => re.test(p));

// .notes/ is host-local dated narrative: a stale path there misleads a human, it does not break a run,
// so it is reported rather than fatal. Everything else that names a path has to resolve.
const ADVISORY = (f) => f.startsWith('.notes/');

if (staleOnly) {
  const bad = new Map(), notes = new Map(), known = new Set();
  for (const [f, t] of sources) {
    for (const m of t.matchAll(PATHRE)) {
      const p = m[1];
      if (existsSync(p) || p.includes('*')) continue;
      if (KNOWN_GONE[p]) { known.add(`${p}   <- ${f}${KNOWN_GONE[p] ? ' — ' + KNOWN_GONE[p] : ''}`); continue; }
      const pend = pending(p);
      if (pend) { known.add(`${p}   <- ${f} — pending: ${pend[1]}`); continue; }
      (ADVISORY(f) ? notes : bad).set(`${p}   <- ${f}`, p);
    }
  }
  const dump = (label, set) => console.log(set.size ? `${label}:\n  ${[...set.keys()].sort().join('\n  ')}` : `${label}: none`);
  dump('BROKEN path literals in code, skills and DESIGN.md', bad);
  dump('\nunsolvable in .notes/ (host-local narrative; fix by hand if it would mislead)', notes);
  console.log(`\nknown-gone / pending (documented, not defects):\n  ${[...known].sort().join('\n  ')}`);
  process.exit(bad.size ? 1 : 0);
}

const rows = [];
for (const f of subjects) {
  const code = [], docs = [];
  for (const [g, t] of sources) {
    if (g === f || !t.includes(f)) continue;
    (g === 'package.json' || g.startsWith('scripts/') || g.startsWith('design/') || g.startsWith('.design/') ? code : docs).push(g);
  }
  rows.push({ f, size: statSync(f).size, code, docs });
}
rows.sort((a, b) => b.code.length - a.code.length || b.docs.length - a.docs.length || a.f.localeCompare(b.f));
for (const r of rows) {
  console.log(`code=${String(r.code.length).padStart(2)} docs=${String(r.docs.length).padStart(2)} ${String(r.size).padStart(7)}  ${r.f}`);
  if (process.argv.includes('-v')) for (const g of [...r.code, ...r.docs].slice(0, 8)) console.log(`        <- ${g}`);
}
const dead = rows.filter((r) => !r.code.length && !r.docs.length);
console.log(`\n${rows.length} files; ${dead.length} cited by nothing (promote or untrack):`);
for (const r of dead.slice(0, 40)) console.log(`  ${r.f}`);
if (process.argv.includes('--json')) writeFileSync('.design/tmp-audit.json', JSON.stringify(rows, null, 1));
