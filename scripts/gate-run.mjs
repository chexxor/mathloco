#!/usr/bin/env node
// gate-run.mjs — the gate set, in dependency order, with the independent steps run side by side.
//
//   npm run verify                 # the deploy gate set (browser-free) — this script is what runs
//   npm run verify:browser         # the browser ritual over the dist that already exists
//   node scripts/gate-run.mjs --serial        # same gates, one at a time (small machine, flake hunt)
//   node scripts/gate-run.mjs --list          # print the steps and their times from the last plan, exit 0
//   node scripts/gate-run.mjs --audit         # every step's severity tier: the re-tally, no silent defaults
//   node scripts/gate-run.mjs check:classes check:design   # a named subset (still in dependency order)
//   GATE_JOBS=1 ...                            # same as --serial, for CI YAML that prefers env
//
// Severity (S240, the operator's letter of 2026-12-19 — "red is hard gate, yellow is soft gate, blue is
// informational"): every step carries a tier. RED is a hard gate — a finding fails the run, blocks its
// dependents, blocks merge. YELLOW is a soft gate — a finding passes the run and merge but is named in the
// manifest and the summary; a persistent yellow carries a written waiver with a named trigger; no
// auto-escalation. BLUE is informational — passes and is named; the probe class given a tier. The arithmetic
// lives in scripts/gate-verdict.mjs (the cost-guard pattern, D290) and is tested by `npm run gate:selftest`,
// which also runs `--audit`: every step in every set carries an explicit tier, so the re-tally counts tags,
// not defaults. A step with no tier defaults to red — the pre-S240 behaviour — but --audit refuses to call
// that a clean table.
//
// Why this exists: the wall clock of the loop decides whether the gates get run. Measured on the dev rig
// (Linux, 16 CPU, node 22.23.4, `npm run <step>` timed one at a time, 2026-11-03):
//
//   check (astro check) 7.21s   build 4.09s   check:cache 0.95s   check:social:selftest 1.78s
//   check:classes 0.42s  check:design 0.15s  check:social 0.41s  db:check 0.39s
//   check:sanitize 0.26s  audit:gate 0.66s   check:deploy 0.36s   -> 16.7s summed
//
// Everything in that list except `check:deploy` reads only `src/` and `design/`, so the chain version of
// `verify` was paying for ten steps that had no ordering between them. `check:deploy` is the only real
// dependency: it opens `dist/server/wrangler.json`, so it waits for `build`. Two stages, then, and the
// parallel version measured 7.6s against 16.7s — the same 21+ checks, not a smaller set.
//
// `astro check` and `astro build` in the same stage was tested rather than assumed, because both touch
// `.astro/`: run concurrently on 2026-11-03 both exited 0 (7.07s wall for the pair) and `check:deploy`
// accepted the artifact. If that ever stops being true on an upgrade, `--serial` is the fallback and this
// file is the place to record the ordering.
//
// The browser set (`verify:browser`) is measured separately and runs only when asked: **85.6s wall for its 7
// steps** on this rig (2026-11-03, jobs=4, wall == work because every step must be ALONE — each runs its own
// Firefox pool, see the note in BROWSER). It was 44.7s before the width sets grew to 1240/640/390/320 (record
// 0022); that is the price of measuring the breakpoints the code actually uses. Its wall clock is one reason it is
// not in `verify`; the other is that the runner needs Firefox, which is an operator call. The log capture below is
// what makes its output survive a green run.
//
// What is deliberately NOT here: `check:discord` (needs a bot token), `check:ai` (needs Groq credentials
// and spends a model call), and the browser gates as a deploy gate (the runner has no Firefox — D123).
// Those exclusions are identical to the ones the old `npm run verify` chain had; only the schedule moved.
//
// Output discipline: each step's stdout/stderr is captured and replayed as a block, so nothing
// interleaves. A step that fails prints its own output under its name; steps that needed it are reported
// SKIPPED rather than run against an artifact that does not exist.
//
// Every step's full output is ALSO written to `.design/tmp-gate-logs/{deploy,browser}/<step>.txt`, pass or fail
// (D144). Why: a green run used to leave the word "ok" and throw the measurement away, and the output is
// where the answer lives whenever a decision has to be taken from a gate — which controls measured what,
// what a probe saw, what the preview will show. It got asked for four times in one session and each time
// the answer cost a re-run of a 50-80s browser step. `.design/tmp-*` is gitignored by an existing rule, so
// this adds no tracked noise, and a run overwrites its own set's directory: the logs are the *last* run.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { loadavg, cpus } from 'node:os';
import { resolve, join } from 'node:path';
import { distState, staleLine } from '../design/dist-fresh.mjs';
import { pageFile } from '../design/emitted-routes.mjs';
// The cost guard lives in its own file so it can have a selftest: as arithmetic inside this scheduler it could
// only be exercised by running the whole 40-step set, which is exactly why it had none (D290).
import { compareCost } from './cost-guard.mjs';
// The severity verdict lives in its own file for the same reason (S240, D290's pattern): the red/yellow/blue
// arithmetic decides whether a ship is blocked, so it ships with the proof that it can fail
// (`npm run gate:selftest`). classify is the single home of the state decision — this runner prints through
// it, the set verdict counts through it, and the two cannot disagree about a step.
import { classify, needSatisfied, resolveTier, verdict as runVerdict } from './gate-verdict.mjs';

const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/**
 * A step is one existing `package.json` script (so `npm run <step>` still works standalone and the
 * gate set here cannot drift from the one a human runs by hand) plus its scheduling.
 * `needs` names steps whose failure makes this one meaningless.
 * `tier` is the step's severity (S240): 'red' (hard — a finding fails the run, blocks its needs children
 * and blocks merge), 'yellow' (soft — passes the run and merge but is named) or 'blue' (informational).
 * Every step in every set carries it explicitly; a step with no tier resolves to red (the pre-S240 default)
 * but `--audit` refuses a silent default. `waiver` — { trigger } — is the written waiver a persistent
 * yellow carries (ruling 4a): the WARN line names the trigger instead of asking for one.
 */
const DEPLOY = [
  { name: 'check', tier: 'red', desc: 'astro check: types in .astro/.svelte/.ts' },
  // `astro check` cannot type-check a .svelte file at all: @measured 2026-11-12 it reports 217 files, 0 errors
  // on a tree whose DiscordSummary.svelte carries a ts(18047) the LSP and svelte-check both report at that line,
  // and it still reports 0 after a deliberately broken .svelte is copied into src/components (D288). Source-only,
  // so before `build` (D118). Cost @measured 2026-11-12 by this gate: 6.3s gate, 2.2s selftest.
  { name: 'check:svelte', tier: 'red', desc: 'svelte-check: every .svelte island plus the TS it reaches - the type surface astro check is blind to' },
  { name: 'check:svelte:selftest', tier: 'red', desc: 'the svelte gate can still fail (7 plantings in one fixture run, plus a clean control)' },
  // The component-composition report's first tooling recommendation (docs/component-composition-score-2026-12-13.md §8.1):
  // the §5 component census was hand-compiled, and hand-compiled was already wrong once (CallToAction reads "0 props"
  // while the file destructures ten). design/component-inventory.mjs generates design/component-inventory.json from the
  // source; this gate re-derives it and fails the disagreement in both directions. Source-only, so before `build` (D118);
  // the record it guards is tracked, so a clone can run it with no host-local state.
  { name: 'check:component-inventory', tier: 'yellow', desc: 'the component inventory matches the source: one row per component under src/components/, its props surface (external names, comments and frontmatter prose excluded), its rest-spread flag, and every call site that opens its tag - a prop added or dropped, a rest-spread appearing or vanishing, a call site moving, a component arriving or leaving without its row is the finding (round-19, the report §8.1)' },
  { name: 'check:component-inventory:selftest', tier: 'yellow', desc: 'the inventory gate can still fail (9 cases: 8 plantings - a prop dropped from the record, a prop invented in it, the rest-spread flag flipped, a component added with no row, a component deleted with its row still in, a call site moved, the record absent, the generator finding nothing (the denominator guard) - plus the shipped record against the source as the clean control; proven able to fail on a real on-disk disagreement too, round-19)' },
  { name: 'check:classes', tier: 'yellow', desc: 'every written class resolves to CSS' },
  // The value behind the class (S042, D321, the second design read §4). DESIGN.md's "Spacing — 4px grid,
  // eight steps" names the ladder and says "never use a step outside that set", and its own Enforcement
  // section admits `check:classes` cannot see it: Tailwind v4's dynamic spacing scale makes `mt-23` (92px)
  // resolve, so "the class generates CSS" is not "the value is on the scale". Source-only, so it can go red
  // before anyone builds (D118). Cost @measured 2026-11-14 by this step: 0.04s gate, 0.03s selftest.
  { name: 'check:scale', tier: 'yellow', desc: 'every margin/padding/gap step written in src/ is one of DESIGN.md\u2019s eight (4 8 12 16 24 32 48 64); no half steps, no bracket px; round 9 §2 whitelists the three macro token names (--space-section/chapter/group) in arbitrary-value form and nothing else' },
  { name: 'check:scale:selftest', tier: 'yellow', desc: 'the spacing-scale gate can still fail (16 cases: 9 plantings — gap-5, mt-23, py-10, mt-7, gap-3.5, p-[13px], a responsive-prefix case, an unwhitelisted macro token, and mt-[96px]/mt-24 proving the whitelist licenses names not values — and 7 clean controls, incl. a comment quoting the defect, which must NOT fire, a sizing utility, which is not a spacing one, and the three whitelisted token writes)' },
  // The privacy rulings of 2026-12-20 (operator answers 2a, D700): usernames
  // never reach the chat summariser, and /privacy is reachable from the
  // closing band through a registry destination. Source-only, so before
  // `build` (D118) - a re-added `${username}:` prefix is caught on the
  // branch that adds it. Truth class (S240): red.
  { name: 'check:privacy', tier: 'red', desc: 'no .author.username reaches the chat summariser in src/lib/discord.ts, the closing band carries the /privacy link with data-cta="privacy-page", the registry declares the privacy-page destination, and src/pages/privacy.astro exists (operator answers 2a, D700)' },
  { name: 'check:privacy:selftest', tier: 'red', desc: 'the privacy gate can still fail (4 plantings: the username prefix restored, the band link dropped, the registry destination dropped, the /privacy page deleted; plus the real sources as clean control)' },
  { name: 'check:design', tier: 'yellow', desc: 'every design path a doc or script cites resolves' },
  // A path a script *cites* is audited by check:design; a path a script *executes* was not. On 2026-11-24
  // D487 renamed design/mark-*.mjs to design/logo-*.mjs and the rename swept the `design/` prefix out of the
  // spawn literals in the rounds that ran them, so `npm run round21` failed with "Cannot find module
  // /home/chexxor/Git/mathloco/logo-geometry.mjs" @measured 2026-11-25 by `npm run round21` at tip 0c96cad
  // (.design/tmp-round-runs/r21-turn6.txt) - a bare name resolves against the process cwd, which is the repo
  // root for npm, for gate-run and for CI. A round outside `verify` is where this hides: the defect is only
  // visible when someone runs the round, and the failing run silently overwrote the tracked record it never
  // produced (D496). Source-only, so before `build` (D118). Cost @measured 2026-11-25 by this step
  // (Linux native, Node 24.22.1): 0.04s gate (271 tracked source files), 0.02s selftest (10 cases, 0 wrong).
  { name: 'check:probe-paths', tier: 'red', desc: 'every script a tracked file spawns by path resolves to a file that exists - a bare name is resolved against the process cwd, which is not the spawner\u2019s directory' },
  { name: 'check:probe-paths:selftest', tier: 'red', desc: 'the spawn-path gate can still fail (12 cases: 4 plantings - a bare probe name whose file lives in design/, a bare name with no such file anywhere, argv assembled into a variable first, a qualified path into a directory that no longer holds it - and 8 clean controls: a qualified path that exists, resolve(HERE,\u2026), a fixture list of strings, prose naming a probe in a comment, a file that spawns nothing, a bare name that really is at the repo root, a spawn literal quoted inside a string, the plantings in this file itself, and a spawn in a comment) @measured 2026-12-02 by `node scripts/check-probe-paths.mjs --selftest` (12 cases, 0 wrong)' },
  // The palette round of 2026-11-14 (D316) moved 23 colour tokens in one commit, and nothing between design
  // rounds re-checks the bars DESIGN.md states. `check:classes` proves a class resolves, not that its colour
  // clears anything — the pitfall register's `gap-5` story. Source-only, so before `build` (D118).
  // Cost @measured 2026-11-14 by this step: 0.04s gate, 0.08s selftest.
  { name: 'check:contrast', tier: 'red', desc: 'every @theme colour is an oklch triple the palette record solved, every asserted pair clears its bar, reserved hues stay 40 degrees apart, and no paint literal sits outside the token file' },
  { name: 'check:contrast:selftest', tier: 'red', desc: 'the contrast gate can still fail (11 plantings: a muted step off the 4.5 bar, a hairline under the 3.0 boundary bar, a tint promoted to a layer, an accent off the band, a hover fill under its own label, two reserved hues 6 degrees apart, an accent that is Target red, a brand collision deeper than the recorded one, an invented token, a hex token, a hex in a style attribute; plus the shipped file as the clean control)' },
  // The roadmap is one file (.notes/PLAN.md, host-local) and MILESTONES.md is its tracked projection. Two
  // files claiming "what is next" drift, and the drift is invisible in a table cell (S015). Reads prose, so
  // it runs before build; the selftest plants each defect class and requires a named failure.
  { name: 'check:plan', tier: 'red', desc: 'the plan, its tracked projection and NEXT.md agree; every milestone has an exit gate' },
  { name: 'check:plan:selftest', tier: 'red', desc: 'the plan gate can still fail (27 plantings, each required to produce a named failure, plus 2 negative controls the detector must NOT flag - a px constant with no cost verb, and a nonexistent path written in the description column of a gate row - and the unmutated plan as clean control; 11 of the plantings are runnable in a CI clone with no .notes/) @measured 2026-12-07 by `node scripts/check-plan.mjs --selftest` (27 plantings all detected, 2 controls held, 0 wrong)' },
  // MS29 (S207, D602): a tally quoted in prose is a claim about a table, and nothing counted the table. The
  // publisher list's verdict column said 2 AGGREGATE / 2 ASK / 11 REJECT while `MILESTONES.md`, `PLAN.md` and the
  // session report said 1 ASK / 12 REJECT - the Joint Mathematics Meetings row reads `ASK`, and a reader
  // re-trying a rejection the table never made would be acting on a number nobody counted @measured 2026-12-07.
  // Prose-only, so before `build` (D118). Cost @measured 2026-12-07 by `node scripts/check-publisher-tally.mjs`
  // (Linux native, Node 24.22.1): 0.033 s gate, 0.029 s selftest.
  { name: 'check:publisher-tally', tier: 'red', desc: 'every verdict tally quoted in the plan, the tracked projection and the session reports equals the verdict column of `docs/spec/source-contract.md` §4b, and every publisher row carries a verdict' },
  { name: 'check:publisher-tally:selftest', tier: 'red', desc: 'the tally gate can still fail (9 cases, 0 wrong @measured 2026-12-07: 5 plantings - an under-counted ASK, a REJECT row reclassified ASK, a verdict cell stripped, the table header deleted, §4b renamed - plus 3 clean controls and a host-local-plan planting; every contract mutation is asserted to change the file, so a no-op planting cannot print ok)' },
  { name: 'check:decisions', tier: 'red', desc: 'the tracked decision index matches the log, and no D-id citation dangles' },
  { name: 'check:figures', tier: 'yellow', desc: 'a measured number in DESIGN.md carries a date, and that date is not stale' },
  // Tracked prose is a contract, and a markdown table row with the wrong cell count still renders: the extra or
  // missing cell becomes an unnamed column at the right edge. `MILESTONES.md` carried one such row (A2, three
  // cells under a four-column header) and one in the parked table, both introduced by hand-resolved merges,
  // and both invisible in a diff @measured 2026-11-08.
  { name: 'check:tables', tier: 'yellow', desc: 'every markdown table row in the tracked prose has its header\'s cell count' },
  { name: 'check:tables:selftest', tier: 'yellow', desc: 'the table gate can still fail (3 plantings: an extra cell, a missing cell, a short header; 4 clean forms)' },
  // MS40 (S085, D458): `docs/` grew a router, an ADR set and 17 tracked how-to pages in three days, and nothing
  // asked whether a page that lands is reachable. `check:plan` compares milestone status, `check:decisions`
  // checks ids, and `check:design` resolves path literals - none of them knows that a file with no index row is
  // invisible to the clone it was written for. Reads tracked text only, so before `build` (D118).
  // Cost @measured 2026-11-20 by this step: 0.06s gate, 0.07s selftest (5 plantings).
  { name: 'check:docs-routes', tier: 'yellow', desc: 'every tracked page under docs/ has exactly one row in the index that owns it (router: one row per document; the runbook index: at least one, because one runbook answers several symptoms), and no index row points at a file that is not tracked' },
  { name: 'check:docs-routes:selftest', tier: 'yellow', desc: 'the docs router can still fail (5 plantings: a routed document with no row, a row whose target does not exist, the same document routed twice, a runbook the index stopped routing, and an index whose tables stopped parsing - the silent-pass case)' },
  // MS40 (S086, D459): the runbooks became tracked on 2026-11-20, which put 267,130 b of operating knowledge into
  // git history and in front of the Worker build. The shape scan before the move found 2 assignment-shaped lines
  // and 0 live secrets; this gate is what keeps the next hand-written runbook from re-importing a shell history.
  // The test is the shape, not the word - keyword density in these files is 24-48 mentions, which is prose about
  // tokens. Reads tracked text only, so before `build` (D118). Cost @measured 2026-11-20 by this step: 0.06s gate,
  // 0.07s selftest (3 plantings, 4 clean forms, the tracked corpus as the control).
  { name: 'check:docs-no-secrets', tier: 'red', desc: 'no tracked page under docs/ carries an assignment-shaped credential (a name saying key/token/secret, then : or =, then a value) - name the secret and where it lives, never the value' },
  { name: 'check:docs-no-secrets:selftest', tier: 'red', desc: 'the no-secrets gate can still fail (3 plantings: an uppercase assignment, a lowercase prose assignment, a value inside a code fence; 4 clean forms that must pass: a bare name, an empty assignment, an angle-bracket placeholder, and a colon naming where a secret lives)' },
  { name: 'check:social', tier: 'yellow', desc: 'the committed share card against its painted report, and that report against the palette this tree declares now; the logo LINES are held to the 3.0 graphic bar and any painted REGION (a face) to the 1.35 layer bar, and a fill where the table draws a line is a count disagreement (D101, D499)' },
  { name: 'check:social:selftest', tier: 'yellow', desc: 'the card checks can still fail (10 plantings: painted amber, a light ground, a run with no ink in its box, two display steps, a path word in the wrong hue, a missing logo shape, a logo stroke under the 3.0 graphic bar, a logo FACE under the 1.35 layer bar, a fill painted where the table draws a line, and a committed card whose palette went stale — the last three added 2026-11-26, D499) @measured 2026-11-26 by `node scripts/check-social-card.mjs --selftest` (10 plantings, 0 wrong)' },
  // The tab glyph is the other committed image artifact, and until 2026-11-14 it had no gate at all: it
  // shipped Tailwind's default #3b82f6 with a `white` glyph (3.68, under the 4.5 text bar) from the Init
  // commit through the whole design pass, because check:classes scans src/ utility writes, check:design
  // audits design/, and check:render measures pages in a browser that never paints a favicon (D310).
  // Source-only, so it can go red before anyone builds (D118). Cost @measured 2026-11-25 by this step
  // (Linux native, node 24.22.1, `node scripts/gate-run.mjs check:favicon check:favicon:selftest`):
  // 0.18s gate, 0.21s selftest — up from 0.11/0.13 (D485, rule 1 asks a real renderer) and 0.16/0.16, because rules 6-7 rasterize the tab (D494).
  { name: 'check:favicon', tier: 'yellow', desc: 'the tab logo is a document a renderer loads, carries provenance naming the row/ground/weight it was generated from, REGENERATES byte-for-byte from design/logo-tab.mjs, paints exactly the stroked and filled shapes its own row declares (the shipped Q5 mark: 6 strokes + the pole dot, the far equator arc not drawn), uses only @theme tokens, sits on ONE plate, draws only lines the logo\'s own table names for that plate, holds every line at the 3.0 graphic bar (4.5 for a one-line mark), never makes a reserved join-path hue the ground, has bytes at the 16px slot, and sits on the plate the ratified tab ground names - a shipped pick regenerated on the other plate is a finding, because rule 8 compares the artifact with the ground it CLAIMS, not the one the operator ruled (eleven rules in two halves, D485 + D494 + D498 + D547 + D572)' },
  { name: 'palette:selftest', tier: 'yellow', desc: 'the one @theme reader resolves every declared token to bytes a painted pixel is compared against, and its round-trip guard catches the unit slip (L is 0..1 here; tripleToBytes wants a percentage) that made all 23 tokens resolve toward #000000 and collapsed paper/ink to a contrast of 1.00 (D485)' },
  { name: 'check:favicon:selftest', tier: 'yellow', desc: 'the favicon gate can still fail (23 cases: 18 plantings — a named colour, a Tailwind hex, a token the logo never paints as a line, a line under the graphic bar, a reserved channel hue as the plate, a mark painted in its own ground, two grounds on one frame, no plate, a 0.14 device px line (refused by the floor AND the byte count), a hand-edited stroke width, a provenance weight that lies, a stripped provenance line, a deleted pole dot, a comment carrying a token name so a parser refuses the document (D485), a missing file, a line painted in a colour the logo no longer names as a line (the T8/ink row, D546), a shipped pick that still draws the far equator arc in dashes (the defect D547 removes), and a shipped pick regenerated on the plate the ruling does not allow (the ink ground, refused by rule 11 since D572) — plus 5 controls: the shipped artifact and generated T1 paper/ink and T9 paper/ink (row C, the re-derived rule admits it) @measured 2026-12-05 by `node scripts/check-favicon.mjs --selftest` (23 cases, 0 wrong)'},
  // The artifact the site serves is now GENERATED, so the gate that proves it is the drawing the table declares
  // can finally join the set: before the pick, `tab:verify public/favicon.svg` would have red the deploy set for a
  // defect that was not in the shipped bytes (the incumbent summand predates the instrument). Cost @measured
  // 2026-11-25 (Linux native, Node 24.22.1) by `node scripts/gate-run.mjs tab:verify`: 0.36s.
  { name: 'tab:verify', tier: 'yellow', desc: 'public/favicon.svg regenerates byte-for-byte from design/logo-tab.mjs for the row and ground its own provenance line names, parses, paints the shapes the logo table declares, and sits on the ground the tab ruling names (D498, D572)' },
  { name: 'check:tab:selftest', tier: 'yellow', desc: "the tab generator's verdict can still fail (10 controls including the shipped artifact and the gold rows read from the round record, 7 planted defects — a hand-edited stroke, a lying weight, a stripped provenance, a row id that does not exist, a comment with a double hyphen, a deleted meeting point, and a shipped pick on the plate rule 11 refuses (the ink ground, D572) — 2 legibility refusals (N0 0.18px, T4 0.75px at the 16px slot, against D119's 1.5 device px floor), the ship guard refusing public/favicon.svg without a ruling while leaving its bytes untouched, and the row guard refusing an unknown id and the incumbent id by name) @measured 2026-12-05 by `node design/logo-tab.mjs --selftest` (25 cases, 0 wrong)" },
  { name: 'db:check', tier: 'red', desc: 'schema and migrations agree, no database opened' },
  { name: 'check:sanitize', tier: 'red', desc: 'summary rendering stays text-only' },
  // The descriptor is one phrase in three files (`const locator`, `seo.title`, the page `<Layout title>`), and the
  // tree sat 2-of-3 for a day with every gate green. Reads source, so it runs before `build` (D118's rule).
  { name: 'check:copy', tier: 'yellow', desc: 'the club descriptor: three slots, one phrase, no superseded form, no date' },
  { name: 'check:copy:selftest', tier: 'yellow', desc: 'the copy gate can still fail (10 plantings, each into a fixture copy)' },
  // The harvested topic archive (MS41, S088, D461, D463). Source-only: it reads data/discord-threads.json, not
  // dist/, so it runs in the pre-build wave (D118). It joins the set in the same commit as the file it polices -
  // a gate that exits 1 on a missing artifact must not enter the deploy set before the artifact is scheduled.
  // Cost @measured 2026-11-20 by this step (Linux native, Node 24.22.1): gate 0.05s, selftest 0.05s - no build, no browser.
  { name: 'check:thread-topics', tier: 'red', desc: 'the harvested topic archive keeps its contract: every topic that may render has evidence and an operator signature, evidence is a pointer (channelId, channelKind, channelName, date, messageIds) and never prose or an author, no handle / snowflake / link / token shape appears in a printed name or anywhere in the file, no key is unscoped, and the published view leaks nothing private (S088, D461, D463)' },
  { name: 'check:thread-topics:selftest', tier: 'red', desc: 'the topic-archive gate can still fail (34 cases: 19 file-side plantings - no evidence, evidence with no message ids, an undated exchange, prose in evidence, an author field, an evidence channel named after a member, an unsigned approval, two entries for one thread, a handle in a printed name, a snowflake pasted into a signed gloss, a link pasted into a signed gloss, a link in a topic, an unscoped thread key, a snowflake in a topic, a handle anywhere in the file, a token-shaped string, an unscoped source key, a message id in an alias, the wrong contract version - plus 6 built-side plantings: a message id in a data attribute, an evidence date printed beside a topic, an alias printed instead of the signed topic, a member mention in visible text, a signed row dropped from the list, a message id in a built JS chunk - plus the 9 cases that the contract holds: near-duplicates collapse, the merge is idempotent but for harvestedAt, publishedThreads leaks no private field, a missing document is named, a document with no threads array is named, an author comment and a channel name inside its own topic are not leaks, the shipped built shape is clean, the fixture with its review queue is clean, and the notes name what is pending rather than what is broken) @measured 2026-12-02 by `node scripts/check-thread-topics.mjs --selftest` (34 cases, 0 wrong)' },
  // `check:ics` reads `dist/client/events.ics` (scripts/check-ics.mjs:31-32), so it belongs in the artifact
  // wave. It was scheduled before `build` @measured 2026-11-12: a fresh clone - CI, or anyone's first checkout -
  // has no dist/, and the gate reported "FAIL artifact: ... is missing - build first" while every other step
  // in the wave passed. The selftest plants in-memory clones of the committed `data/events.json`, so it needs
  // nothing. Since MS42 (D471) its rules include the file's one harvest stamp: the runway (D188) and the
  // `stalenessOkUntil` hatch — the reader's half of a freshness rule whose writer half left this repo. Round-11
  // §1.5 (2026-12-10, operator-routed) re-specified the feed itself: the rows are the window `/dates` prints,
  // `DTSTAMP` is the build stamp, and `X-WR-CALDESC` carries no date range — the gate re-renders with the
  // artifact's own stamp so the byte-diff stays exact. `check:feed-truth` (W7) holds the shipped bytes to the
  // same re-spec from the subscriber's side.
  { name: 'check:ics', tier: 'red', desc: 'the published calendar: RFC 5545 traps, UID stability, the built /events.ics bytes, the file\u2019s one self-statement on X-WR-CALDESC with no date range (round-11 §1.5), no event body carrying a date range (S185), and the age of its one harvest stamp (D188, D471)', needs: ['build'] },
  { name: 'check:ics:selftest', tier: 'red', desc: 'the calendar gate can still fail (58 cases @measured 2026-12-10 by `node scripts/check-ics.mjs --selftest` (58 cases, 0 wrong): the round-5 plantings, the stamp-age pair that pins the 21-day window at its edge from both sides, the three that pin the file\u2019s self-statement (line deleted, line doubled, line carrying a date range — round-11 §1.5), the byte-side DTSTAMP planting (a VEVENT stamping itself differently from the file), the shape-anchored DATE and instant traps (the unconfirmed-row mutation now picks the upcoming row, not `events[0]`, and the twin planting builds its own live+cancelled pair inside the window), and the `description-season-range` pair. Six of them had to clear the live hatch the shipped snapshot now carries (D580) — a hatch left in place silences the rule and the planting prints ok while measuring nothing' },
  // The two fixtures `social-event-publisher` ships with its own suite are run here through **this** repo's rules
  // (MS42, ADR-0010, docs/spec/event-data-handoff.md §"The two vendor fixtures are a test in this tree, not a
  // sample"). The standard's file must pass, the deliberately broken one must fail with each planted defect named,
  // and both blob ids are pinned, so a fixture edited in this tree stops being the far side's test file. This is
  // the only step that can see the two repositories disagree about the contract: every other gate reads
  // `data/events.json`, which is one side's output. It imports `check-ics.mjs` as a library, so no rule is copied.
  // Source-only, so before `build` (D118). Cost @measured 2026-11-23 by this step (Linux native, Node 24.22.1):
  // gate 0.10s, selftest 0.35s — no build, no browser, no network.
  { name: 'check:handoff', tier: 'red', desc: 'the vendored fixtures through this repo\u2019s own calendar rules: the standard\u2019s shape passes, the broken one fails with all 6 planted defects named, and both blob ids still match what was vendored 2026-11-17 (MS42, ADR-0010)' },
  { name: 'check:handoff:selftest', tier: 'red', desc: 'the differential can still fail (10 cases: 4 plantings that repair one defect in the broken fixture, 1 that swaps it for a clean file, 1 that breaks the standard\u2019s fixture, 1 that breaks the published file, the blob-pin planting, the skip-list assertion, the clean control @measured 2026-12-10 by `node scripts/check-handoff.mjs --selftest` (10 cases, 0 wrong))' },
  // W7 (round-11 critique §4): the shipped bytes as a subscriber reads them. It reads `dist/client/events.ics`
  // and the `/dates` page (through the render snapshot, since ADR-0012 made that route server-rendered), so it
  // rides after `render:snapshot`, which needs `build`. The selftest plants in memory over the shipped bytes or
  // a synthetic feed, so it needs the artifact too but no browser.
  { name: 'check:feed-truth', tier: 'red', desc: 'the published feed held to the round-11 §1.5 re-spec from the subscriber\u2019s side: no STATUS:CANCELLED VEVENT, every DTSTAMP within 24h of the build, X-WR-CALDESC carrying no digit, the set of DTSTARTs equal to the dates /dates renders, and no VEVENT before the build date (W7, round-11 §4)', needs: ['render:snapshot'] },
  // `needs: ['render:snapshot']` on the SELFTEST too (D633's class, hit for real @2026-12-11T19:31Z):
  // the gate reads the artifact, and so does the selftest's "shipped artifact" clean control — but only
  // the gate carried the needs, so in the four-way parallel set the selftest ran while render:snapshot
  // was still writing .design/rendered and read a half-written /dates page (the manifest that run read
  // 175 ok / 1 failed on this line; the same selftest run directly against the settled artifact reads
  // 7/0). An entry whose clean control reads an on-disk artifact owes the needs of that artifact, or the
  // rig hides the race exactly the way it hides a missing dist/.
  { name: 'check:feed-truth:selftest', tier: 'red', desc: 'the feed-truth gate can still fail (7 cases @measured 2026-12-10 by `node scripts/check-feed-truth.mjs --selftest` (7 cases, 0 wrong): 5 plantings — a cancelled row in the feed, a stamp older than a day, a date range in X-WR-CALDESC, a VEVENT before the build date, the feed and the page disagreeing about the window — plus 2 clean controls, the zero-state feed and the shipped artifact)', needs: ['render:snapshot'] },
  // Round-12 §6 W4 (`check:harvest-stamp`): D631's harvest-stamp rule, enforced from the file side — the
  // build stamps the file it made, and no harvest stamp rides into it (D634's answer to round-12 §2(i)).
  // W7(b) holds every DTSTAMP to within 24h of the build, which catches a harvest stamp only while the
  // harvest is old; this gate closes the fresh-harvest gap: a VEVENT stamping itself with the snapshot's
  // `source.fetchedAt` fails by name even when that stamp is new. It reads `dist/client/events.ics` and
  // the committed `data/events.json`, so it needs `build` like `check:ics`; the selftest plants in memory
  // over the shipped bytes or a synthetic feed, deriving its stamps from the snapshot so the planting
  // moves with the harvest. **Round-12 W3 (`check:tombstone`) is deliberately NOT built hollow**: its
  // claim (vanished rows need STATUS:CANCELLED tombstones) is superseded for the window feed by D631 +
  // D634 — W7(a)/(e) hold the opposite, the feed has never shipped to a live surface (production
  // `/events.ics` 404 on both hosts @measured 2026-12-10 by probe:live), and D72 holds at the data
  // layer. The supersession's evidence is D634.
  { name: 'check:harvest-stamp', tier: 'red', desc: 'the harvest stamp never rides into the published file — no VEVENT DTSTAMP in dist/client/events.ics equals any harvest stamp the snapshot carries (the file-level source.fetchedAt or any row\u2019s own), which is D631\u2019s rule enforced where W7(b)\u2019s 24h window cannot reach: a fresh harvest (round-12 §6 W4, D634) — 1 VEVENT, 1 harvest stamp, 0 findings @measured 2026-12-10 by `node scripts/check-harvest-stamp.mjs`', needs: ['build'] },
  { name: 'check:harvest-stamp:selftest', tier: 'red', desc: 'the harvest-stamp gate can still fail (7 cases @measured 2026-12-10 by `node scripts/check-harvest-stamp.mjs --selftest` (7 cases, 0 wrong): 3 plantings — a VEVENT stamped with the snapshot\u2019s file-level harvest stamp, a row-level harvest stamp riding in, and one harvest-stamped row among a clean feed with the planted UID named — plus 4 controls: the shipped artifact, the zero-row feed, a build-stamped synthetic feed whose stamp is derived so a refreshed harvest cannot turn the control into a planting, and the harvest list reading both the file-level and the row-level stamps)' },
  // W6 (round-11 critique §4): the zero state at frozen clocks. It renders `/` and `/dates` through
  // render-snapshot at five instants derived from the snapshot (t-1d, t-0h, t+1m, t+1d, zero-upcoming) and
  // reads the prerendered routes at their build stamp, the ADR-0012 doctrine. It needs `build` for the
  // artifact; the selftest re-renders the same instants, so it needs the artifact too but no browser.
  { name: 'check:zero-state', tier: 'red', desc: 'the round-11 zero state held at every clock the rules can put it in (W6): no date behind the frozen clock wears the next-meeting handle, no nav badge is painted over a zero calendar, no \u201cNext meeting\u201d is painted over a zero calendar, no headline carries a numeral zero, every /dates headline count matches the rows it prints, every surface that owes the zero visitor an answer paints one, and the zero answer names where the next date will be posted (round-11 \u00a7\u00a71, 4; the service audit\u0027s P0-3, 2026-12-17)', needs: ['build'] },
  { name: 'check:zero-state:selftest', tier: 'red', desc: 'the zero-state gate can still fail (8 cases + clean control @measured 2026-12-17 by `node scripts/check-zero-state.mjs --selftest` (8 cases, 0 wrong): 8 plantings — the nav badge re-planted on the zero calendar, the /dates headline reverted to the numeral zero, a headline count that disagrees with the rows painted, a past date wearing the next-meeting handle, \u201cNext meeting\u201d painted over a zero calendar, the hero card re-dated behind the clock, the zero-state answer block renamed out of existence, the zero answer renamed so it never names where the next date is posted — plus the clean control: the shipped artifact at all five instants and the prerendered routes at the build stamp)', needs: ['build'] },
  // MS87-c (the service audit's P1-2c, 2026-12-17): the page's published schema.org Event and the page's own
  // handles must agree — same build, two sources. Reads the artifact + render snapshot (the SSR routes live in
  // the snapshot, ADR-0012), so it rides after `render:snapshot`.
  { name: 'check:jsonld-event', tier: 'red', desc: 'the page that paints the next meeting publishes one JSON-LD Event whose startDate equals the page\u2019s own data-start handle (±0 min, ±0 days), whose location.name equals the page\u2019s venue handle, and whose address equals the page\u2019s — same build, two sources, must agree; a zero-date page, a past-row page and a page whose hour is unset (D169) owe no Event and ship none; the owed-but-missing shape is red, not silent', needs: ['render:snapshot'] },
  { name: 'check:jsonld-event:selftest', tier: 'red', desc: 'the jsonld-event gate can still fail (10 cases, 0 wrong @measured 2026-12-17 by `node scripts/check-jsonld-event.mjs --selftest`: 6 plantings — a startDate a day off the rendered date, a location.name off the venue handle, an Event on a zero-date page, an Event on the past-rows page, a dated page that lost its Event block, a data-start handle off the published instant — plus 4 clean controls, the shipped pages as they ship at every shape it ships today)', needs: ['render:snapshot'] },
  // W8 (round-11 critique §4): the rhythm claim's weekdays held to the rows it names. It reads the rendered
  // /dates (render-snapshot at one route, the ADR-0012 shape), so it needs `build`; the selftest re-renders
  // the same route and plants in the string.
  { name: 'check:cadence-claim', tier: 'red', desc: 'the rhythm claim\u2019s weekdays, held to the rendered /dates rows (W8, round-11 \u00a74): every weekday the ratified claim names appears in a printed row within the next 28 days, or the page carries a stated pause (the conditional cadence-pause span, or the zero headline, which carries the state); a pause painted while every weekday is backed is the stale-sentence finding', needs: ['build'] },
  { name: 'check:cadence-claim:selftest', tier: 'red', desc: 'the cadence-claim gate can still fail (5 cases + clean control @measured 2026-12-10 by `node scripts/check-cadence-claim.mjs --selftest` (5 cases, 0 wrong): 3 plantings — the stated pause deleted from the page that needs it, the claim naming a weekday the rows do not back with the pause gone, the pause painted while every named weekday is backed — plus 2 controls (the claim cleared, the zero headline carrying the state) and the clean control: the shipped page as rendered)', needs: ['build'] },
  // The sign-up link map: a dated stamp on every URL the config prints, and the shape of each link. The two
  // scraped event snapshots it used to date-check are deleted with their fetchers (MS42, ADR-0010); the one
  // dated calendar file is `data/events.json`, and its age is ruled by `check:ics` above, not twice.
  // Reads committed JSON only, so it runs before `build` (D118). `check:rsvp:links` — the probe that produces
  // the stamps — is NOT here: it reaches the network, the same exclusion class as check:discord and check:ai.
  { name: 'check:rsvp', tier: 'red', desc: 'every printed platform URL carries a stamp under 60 days that answered 2xx/3xx (or a named human\u2019s dated confirmation, D280), every link matches its platform\u2019s shape, and every platform the resolver knows is declared (D272, MS42)' },
  { name: 'check:rsvp:selftest', tier: 'red', desc: 'the link-map gate can still fail (49 cases: 19 link-map cases — 14 plantings, 5 clean controls — plus 15 resolver match-rule cases, 10 preference-reorder cases and 5 join-channel cases @measured 2026-12-08 by `node scripts/check-rsvp.mjs --selftest`; the snapshot plantings left with the fetchers)' },
  // The page gate's own defect catalog runs on in-memory fixture pages, not on dist/, so it can fire on a
  // branch nobody has built yet (D118). 43 cases = 42 plantings plus one clean control page: missing cluster,
  // wrong date, invented hour, an unsettled hour painted as settled, missing note, a note claiming an absence
  // the resolver disproves, wrong order, dead rel, closed-platform link, a dropped guild event page, a completed
  // guild event painted as a sign-up path, an event page swapped for the bare invite, stale Meetup and Discord
  // stamps, an age painted 3.7 days off a correct stamp, and headcounts painted in text (12 going, the roster
  // tally "280 on the Meetup list", "142 members", "14 RSVPs") and in attributes (D276).
  { name: 'check:rsvp-page:selftest', tier: 'red', desc: 'the page gate can still fail (78 cases @measured 2026-12-08 by `npm run check:rsvp-page:selftest` (78 cases, 0 wrong): 71 plantings each named - the row and standing-cluster cases, the hero-card cases, the exit-band cases including the two band-order plantings MS76 (S189, D584) moved here from the retired browser gate, the seven headcount shapes, the platform-mark and sprite cases - MS79 (S195, D590) added the three that name a sprite defect by name: a glyph referenced with no symbol shipped, a symbol shipped that no `<use>` references, and the same glyph defined twice - the sign-up island cases and the `/past` date cases - 6 clean controls (rows that each own their date page with no standing row, the hero card painted like a row, its exits nested one div deeper, the sourced turnout slot in its own words, a tally living only in a shipped comment, a past row on a date the harvest made that has finished) and the resolver-agrees page. The four anchor/host-ceiling cases left with the rule when MS81 (S209, D604) moved it to check:link-ceiling, where the denominator is every served route' },
  // The platform sprite (S026, D294) is claimed once per page render by the cluster that paints a platform glyph -
  // and since **MS79** (S195, D590) claimed **per glyph**, so a render that shipped Meetup and Facebook does not
  // also ship Discord's path data (@measured 2026-12-07 by `node design/platform-mark-cost.mjs`: 523 gzip of path
  // data per card page, 613 and 587 gzip of page delta). Keyed
  // on anything that outlives a render - a path, a counter - a warm process answers every request after the
  // first with `<use>` refs and no symbols: three empty 16px boxes @measured 2026-11-13 by
  // `node design/sprite-claim.mjs --base http://localhost:4322` (request 2 of `/`: 0 symbols, 5,270 bytes
  // smaller than request 1). Every route here is `prerender = true`, so dist-based gates (check:rsvp-page 5c/9b/9c,
  // check:render 4c) read a page rendered once and cannot see it (D297). Source-only, so before `build` (D118);
  // cost @measured 2026-11-13 by this gate: 0.15s gate, 0.16s selftest.
  { name: 'check:sprite-claim', tier: 'red', desc: 'the sprite claim is keyed on the render (Astro.locals in a WeakMap of shipped platforms), not on the path; every call site names the glyphs it paints and guards the emit, and PlatformMarks filters the table rather than printing it whole' },
  // The producer of the operator's stray "0" on `/dates` (S216, D612), killed at the source: `{list.length && <Markup/>}`
  // tests a number instead of comparing it, and Astro renders a falsy number as text, so an empty list paints a
  // literal `0`. Four guards in src/ carried the shape @measured 2026-12-08 (EventCard x2, PlatformMarks,
  // SignUpLinks); all four now compare (`> 0 &&`), the house shape Schedule.astro already writes. Source-only, so
  // before `build` (D118); the artifact half is `check:stray-number`. Comments and string literals are blanked
  // first (line numbers preserved), so a comment quoting the shape does not fire.
  { name: 'check:falsy-render', tier: 'red', desc: 'no .astro template guards an emit by testing a number where it must compare one: `.length &&` / `.size &&` before markup, or `{name && markup}` where the frontmatter binds name to a length, a Number()/parseInt()/Math. result or a numeric literal (S216, D612) - 26 templates read, 16 guards audited, 0 findings @measured 2026-12-08' },
  { name: 'check:falsy-render:selftest', tier: 'red', desc: 'the falsy-render gate can still fail (16 cases @measured 2026-12-08 by `node scripts/check-falsy-render.mjs --selftest` (16 cases, 0 wrong): 7 plantings named - PlatformMarks back to a bare `.length` (the shipped defect, re-planted), a card guard reverted to `.length &&` (a row paints 0 above its box), a standing-band guard that tests the number instead of comparing it, `.size` tested instead of compared, a guard on a frontmatter number (the same bug wearing a variable), a literal 0 bound to a name and then guarded, and a URL that must not desensitise the region after it - plus 9 controls: the comparing guard, guards on strings and ternaries, the shape inside a quoted string, block and line comments quoting the defect, a number painted as DATA, a name bound to both a number and a string (refused rather than guessed at), the `.mjs` scoping case, and the denominator assertion that a planted fixture lands inside the 26-file walk' },
  // The join page's own defect catalog (S033, D303): it recomputes the channels from `joinChannels()` and compares
  // them with what the built page paints, so a channel added to the config without a row - or a row naming a
  // platform the resolver does not have - fails on the branch that did it. Its fixtures are in memory, so it can
  // fire before anyone builds (D118).
  { name: 'check:join:selftest', tier: 'red', desc: 'the join gate can still fail (20 cases @measured 2026-12-02 by `node scripts/check-join-page.mjs --selftest` (20 cases, 0 wrong): 15 plantings each named, 3 clean controls (a correct page, a date living only in an HTML comment, the footer rebuild key that is chrome rather than a calendar date) and 2 parser assertions' },
  // The dated surfaces, asserted as a SET (2026-11-14, the operator's /join objective: "no page grows a second
  // source of truth for links, dates or claims"). Every ruling that put a date on the site did it one page at a
  // time, and nothing compared the pages that print a date with the rulings that allow it - so a new page could
  // start printing one and only `check:content`'s prose rules would ever look. Its fixtures are in memory, but its
  // clean control is the SHIPPED artifact, so it waits for the artifact and its render snapshot (**S203**, **D598**):
  // in the pre-build wave this step read a snapshot stamped before the build in progress, the two Worker-rendered
  // ruled routes disappeared from its page list, and a clean site reported six findings (@measured 2026-12-07,
  // reproducing with `touch dist/server/entry.mjs` then `node scripts/check-dated-surfaces.mjs --selftest`).
  { name: 'check:dated-surfaces:selftest', tier: 'red', desc: 'the dated-surfaces gate can still fail (52 cases @measured 2026-12-07 by `node scripts/check-dated-surfaces.mjs --selftest` (52 cases, 0 wrong): 27 plantings - an unruled page printing a date, the homepage printing one again, a year-bearing stamp on an unruled page, a ruled page with no data-date handle, a ruled route missing from the build, a nav date written as bare prose, a nav date on the wrong element so the chip has no handle (nav-date-unhandled), a nav chip disagreeing with the schedule, a chip on an empty calendar, three thin chip names (bare label, no aria-label at all, day without the weekday), the hero stating a date the page of record does not print first, the hero and the chip disagreeing, a hero block with no date handle, a footer that says "rebuilt on" with no handle, a regeneration date that is not an ISO date and one set in the future, and the MS77 instant plantings (S193, D588) each keyed to a pinned render clock: a card whose meeting is today printing no relative word, a running meeting labelled "Earlier today", an ended meeting labelled "Today", the midnight edge where yesterday’s meeting is no longer "earlier today", the DST edge where 04:30Z on 8 March is 22:30 the day before in the club’s zone, a hero naming a meeting whose hour has passed while the record prints one that has not, a chip pointing at the meeting that finished today, a chip calling a meeting that is today "next meeting", a relative word painted on a prerendered route, and the no-upcoming-rows fallback; 21 clean controls incl. an empty calendar, an age, a commented date, the shipped chip, the page of record, the footer key on an unruled page, both sides of the meeting-day pair, the midnight and DST silences, the hero that has moved on, a chip naming a later date while today’s finished row is still printed, a baked route with no relative word, an empty window with no card and no chip, and the shipped artifact judged against its own recorded render clock; plus the route-walker assertion and 3 denominator guards - a fixture dist whose manifest names the two Worker routes is refused when it has no snapshot, refused when its snapshot is stamped older than its own entry, and audited when the snapshot is stamped from that entry (S203, D598)', needs: ['check:dated-surfaces'] },
  // The band half of D115 ("at most one dark band per screen, and the band is the site's EXIT") was only ever
  // half-checked: `check:render` counts dark regions on a page that HAS a band and never asked whether a page
  // has one. In-memory fixtures, so before `build` (D118). Cost @measured 2026-11-14 by this step: 0.20s.
  { name: 'check:page-exit:selftest', tier: 'yellow', desc: 'the page-exit gate can still fail (14 cases: no band, a band on the wrong ground, a band with no paths, a band with one path, a band whose nav repeats a path the page\u2019s own nav carries (D407), plus six clean controls incl. the swapped-class band, the band nav carrying only what the page nav does not, and the band\u2019s identity link to / which is not a nav repeat)' },
  // One page, one name (2026-11-14, the commissioned UX read's finding 1, D309). `/schedule` answered to five
  // names depending on where the visitor stood: nav "Dates", title "Schedule", h1 "When We Meet", band
  // "Schedule", homepage button "View Schedule". Every one is fine alone; together they are an alias map the
  // reader has to hold. The verdict here runs on in-memory fixtures, so the rule can go red on a branch nobody
  // has built yet (D118). Cost @measured 2026-11-14 by this step: 0.13s.
  { name: 'check:naming:selftest', tier: 'yellow', desc: 'the naming gate can still fail (20 cases: 10 plantings — nav/title drift, band drift, a page that never names itself, the name only in a comment, a nav label with no page, a title with no site name, two pages labelling one route differently, a date glued to a nav label, an eyebrow above the h1, a section h2 that is another page’s h1 — and 10 clean controls, incl. a subordinate date chip, prose that describes without naming, a subtitle under the heading, and a comment quoting a tag name)' },
  // The heading ladder (S040, 2026-11-14, the second design read §7 D8): `/schedule` printed an h1 and then
  // jumped straight to h3 row titles, and no gate looked at levels at all. In-memory fixtures, so the rule can
  // go red before anyone builds (D118). Cost @measured 2026-11-14 by this step: 0.05s selftest, 0.04s gate.
  { name: 'check:outline:selftest', tier: 'red', desc: 'the outline gate can still fail (19 cases: 13 plantings — h1 to h3, h1 to h4, two h1s, no h1, no headings, an empty heading, an image-only heading, a repeat h1 after going back up, no skip link, a late skip link, a skip link aimed off the main landmark, a main with no id, a skip link that exists only in a comment — and 6 clean controls; the step prints its own counts)' },
  // Outbound links (S041, D317): the read's §5.5 asked for `rel=noopener` + an arrow + an sr-only qualifier. Two
  // of those were already shipped; the defect was a qualifier repeated in the accessible name and four outbound
  // links carrying no qualifier at all. In-memory fixtures, so it can go red before anyone builds (D118).
  // Cost @measured 2026-11-21 by this step: 0.037s selftest, 0.040s gate (Linux native, Node 24.22.1).
  { name: 'check:ext-links:selftest', tier: 'red', desc: 'the external-link gate can still fail (26 cases @measured 2026-12-05 by `node scripts/check-ext-links.mjs --selftest` (26 cases, 0 wrong): 14 plantings - a new tab with no rel, rel without noopener, the qualifier painted in the label, an outbound link with no qualifier, a platform named twice, the exact doubled string the round-3 read quoted, a doubled word with no platform involved, an internal route opened as a new tab, the retired `geo:` map exit painted back on a row, an outbound link on http, a scheme with no host at all, an outbound link that keeps the reader in the same tab, the "new window" wording, all defects at once - 7 clean controls incl. a mailto (the named scheme exception), a hyphenated name, an internal path with no target, an aria-label qualifier, the shipped map exit byte for byte and the shipped cluster anchor byte for byte, plus the derivation assertion. **S191**/**D586** added four artifact cases: the WHOLE shipped artifact as the clean control, the retired `geo:` href written into `/dates` - a route `dist/client` contains no file for - which must fail `scheme-not-https`, and two guards asserting the scanned route list equals `servedRoutes()` and contains at least one Worker-rendered route. With no artifact those four cases cannot run, so the selftest exits 2 rather than printing green. MS76 (F9, S180, D576) moved the `geo:` anchor from a clean control to a planting: a scheme the denominator cannot count is a link no rule reaches. The count was 15 until 2026-11-21, when its own printout contradicted this description @measured 2026-11-21 by `node scripts/check-ext-links.mjs --selftest`)', needs: ['check:ext-links'] },
  { name: 'check:sprite-claim:selftest', tier: 'red', desc: 'the sprite-claim gate can still fail (12 plantings, control clean @measured 2026-12-08 by `node scripts/check-sprite-claim.mjs --selftest`: path key, counter key, never-releases, a claim that keys on the render but not the glyph, path call site, emit without a claim, unguarded emit, a guard that tests the number instead of comparing it - the emit paints a 0, a call site with no platforms prop, a component that ignores the list it is handed, a component that prints the sprite for an empty list, sprite in the layout)' },
  // The promise half of the RSVP rule (S024, D287), added because of the completion audit's second objection:
  // MS12 closed while the plan still named a platform `src/config.json` declared no URL for. No gate compared
  // a milestone's words with the artifact. This one does: the description cell of every milestone row that
  // promises sign-up, against the config's declared links and against every `data-rsvp-platform` the built
  // pages carry. It runs pre-build on purpose — with no dist/ its artifact side is derived from the config, so
  // a plan-side defect goes red on a branch nobody has built yet (D118).
  { name: 'check:rsvp-promise:selftest', tier: 'red', desc: 'the promise gate can still fail (8 plantings: config emptied, row reworded, painted-but-unpromised, a dropped link, a projection that disagrees, no plan, no artifact, an unknown platform name)' },
  // Runs before `build` on purpose: its fixture tree is its own, so a defect in this class is caught on a branch
  // nobody has built yet, and the artifact half of it is the reason it still belongs in this set.
  { name: 'check:escapes:selftest', tier: 'red', desc: 'the escape gate can still fail (37 fixtures: 19 plantings, 17 clean forms, 1 severity case @measured 2026-11-14 by `node scripts/check-escapes.mjs --selftest`)' },
  { name: 'check:cache', tier: 'red', desc: 'summary-cache rules against a fake KV namespace' },
  // `check:cadence` left the set on 2026-12-03 (**MS43** step (3), **S158**, **D552**): the whole scheduler
  // subtree moved to its own workspace, `~/Git/mathloco-event-creation`, so this repo has no scheduler source
  // left to gate. Its own gate is `node check.mjs --offline` there - **114 tests, 114 pass, 0 fail** @measured
  // 2026-12-03 - and a step in the deploy set cannot run a script that is not in the tree.
  // `harvest:selftest` is deleted with the harvester (MS42, S092, D471, 2026-11-23): `data/events.json` is no
  // longer written by a tool in this repo, so the four rules that step planted (never un-cancel a published
  // CANCELLED UID, venue reuse only on a byte-identical raw string, a TZID on both ends declares the hour, never
  // delete a row that dropped out of the feed) moved to the writer, which is `social-event-publisher`. What this
  // repo keeps is the reader's half: `check:ics` audits the file that arrives, and `check:ics:selftest` plants
  // each of its rules. The step count in design/gate-cost.json moves with it.
  // Which dates `/schedule` is allowed to print, checked against the rule module rather than a copy of it. Runs
  // before `build` because it opens no artifact (D118 again: a gate that can go red before anyone builds is a
  // gate that catches the defect on the branch that introduced it).
  { name: 'check:schedule-window:selftest', tier: 'red', desc: 'the schedule-window gate can still fail (25 cases @measured 2026-12-05 by `npm run check:schedule-window:selftest` (25 cases, 0 wrong): 10 rule assertions, 10 page plantings and 5 clean controls, incl. the hero-card count cases and the row that deliberately stays silent because ordering belongs to `check:date-order` (MS76)' },
  { name: 'audit:gate', tier: 'red', desc: 'prod-only npm audit against an explicit allowlist' },
  // A review-round census row is not a note: a `want: 'present'` row makes a sentence load-bearing for as long as
  // the row stands, and the round reading it is not the round that wrote it. Two round-8 rows asserted sentences
  // without ever naming who put them on the page, and it took a visitor noticing one of them to open the question
  // of whether the site was saying the delegate's words (S082, D454). So each prose row that makes the site SAY a
  // sentence has to name its home - a `src/content.json` slot, a file that actually holds the string, a file that
  // composes it, or a ruling id - and a citation that names a file not containing the string fails as a false
  // citation. Source-only: it reads the census file, never an artifact, so it can go red before anyone builds (D118).
  // Cost @measured 2026-11-19 by these steps: 0.06s gate, 0.16s selftest.
  { name: 'check:census-rows', tier: 'yellow', desc: 'every census row that makes a page say a sentence names where that sentence comes from (content slot / source file / generated file / ruling id), and the citation actually holds the string' },
  { name: 'check:census-rows:selftest', tier: 'yellow', desc: 'the census-provenance gate can still fail (11 cases: an unattributed row, a slot that does not exist, a file that does not exist, a real file that does not hold the sentence, a malformed author, a slot holding the wrong sentence, plus a generated:/ruling/declined row accepted and the clean control)' },
  // The operator's question of 2026-12-04 (S171, D566): "Why was a new page never offered as one of the conduct
  // options?" Because the instrument that priced the options only priced surfaces the artifact already had.
  // A content decision is not priced until the surfaces it could occupy are enumerated, and a route the site
  // does not have yet is one of them - so the record that carries the candidates has to say which kind each one
  // is, and either price a new route or name the ruling that refused one. Source-only: it reads the design
  // records, never dist, so before `build` (D118). Cost @measured 2026-12-04 by these steps: 0.06s gate, 0.03s selftest.
  { name: 'check:surface-options', tier: 'yellow', desc: 'every variation record under design/ enumerates surfaces: a candidate set of existing surfaces only, with no priced new route and no ruling refusing one, is incomplete (S171, D566)' },
  { name: 'check:surface-options:selftest', tier: 'yellow', desc: 'the surface-enumeration gate can still fail (12 cases @measured 2026-12-04 by `node scripts/check-surface-options.mjs --selftest`: a missing surfaceAudit, an empty candidate list, no new-surface candidate and no refusal, a refusal in prose, a refusal citing an id DECISIONS.index.md does not define, a priced new route whose inventory is missing, an inventory with no new-route price; plus the clean control, the partial-run exemption, and two scoping cases proving the `{H,C}` family rows of a colour round are NOT read as a surface decision - the false positive this gate produced on design/grill/round24/report.json on its first run)' },
  { name: 'build', tier: 'red', desc: 'astro build -> dist/' },
  // ADR-0012 (D512): `/` and `/dates` are server-rendered, so the artifact contains NO file for them and a
  // probe that walks dist/client measures four pages while the Worker serves six. This instrument renders
  // every route through the built entry and writes the HTML to `.design/rendered/` (outside the artifact,
  // on purpose - see the header of scripts/render-snapshot.mjs). It is a step, not a human habit: the
  // scheduler below makes every `needs: ['build']` step wait for it, so no gate can read a page set that is
  // missing the rendered half. Cost @measured 2026-11-30 by this step (Linux native, Node 24.22.1, load
  // 13.4->14.9/16cpu): 2.1s wall for 6 routes.
  { name: 'render:snapshot', tier: 'red', desc: 'render every route the Worker serves into an auditable snapshot (.design/rendered) - the pages the build does not emit', needs: ['build'] },
  { name: 'check:render-snapshot', tier: 'red', desc: 'the snapshot exists, covers every route the build did NOT emit, is stamped from the artifact on disk, is real HTML, and is not inside dist/client (ADR-0012, D512)', needs: ['render:snapshot'] },
  { name: 'check:render-snapshot:selftest', tier: 'red', desc: 'the snapshot gate can still fail (9 cases @measured 2026-12-02 by `node scripts/check-render-snapshot.mjs --selftest` (9 cases, 0 wrong): 7 plantings - a server-rendered route with no snapshot, a snapshot older than the artifact, a snapshot that is not a page, an empty snapshot file, a snapshot written INSIDE dist/client, a manifest whose route list stopped parsing, a route rendered with a non-200 - plus 2 clean controls: the shipped snapshot and a build that emits every route', needs: ['check:render-snapshot'] },
  // Round 10 §5 (S222/D622): the pixel half of the loop break. Six rounds of text-layer defects survived a
  // gate set that read bytes and never concatenated a text stream; this step photographs every served route
  // and fails the DEPLOY set - therefore npm run deploy, therefore wrangler - when a route paints nothing.
  { name: 'render:shots', tier: 'red', desc: 'a PNG per served route per viewport (320/390/1240) into .design/render, and a build that fails on zero pixels - a missing, 0-byte, undecodable or solid-colour frame is the finding; the release checklist (docs/howto/deploy-pipeline-workers-builds.md) additionally requires a human to open 4 PNG files before wrangler deploy (round 10 §5, S222/D622). It stands down loudly where firefox is definitively absent (probe `firefox --version` -> ENOENT: exit 0, a note, stale frames deleted) - the Workers Build image has no firefox and the 2026-12-10T07:43Z hook build failed 18/18 frames on `spawn firefox ENOENT`, reproduced locally under node 22.23.4 (D630); where firefox is present - the rig, where the PNG files have their audience - the run is unchanged and still fails the build on a zero-pixel frame, and a browser that is present but broken is a rig defect the step does not stand down past', needs: ['render:snapshot'] },
  { name: 'render:shots:selftest', tier: 'red', desc: 'the shot gate can still fail (@measured 2026-12-10 by `npm run render:shots:selftest`: 11 cases 0 wrong on the rig - 5 unit plantings (a solid-colour frame, a 0-byte PNG, a missing PNG, an undecodable file, a shot record with no file), 2 unit controls (a frame with a colour range is silent; the verdict finds exactly 5), the stand-down pair (a child render-shots with PATH emptied must exit 0 with the SKIP note and must delete the stale frame it is shown), and the end-to-end pair (the fixture\u2019s /chat page blanked to an empty body must fail the shipped verdict with a named zero-pixel finding, and the shipped / beside it must paint real pixels); 9 cases 0 wrong browserless, the e2e pair saying it stood down (D630)', needs: ['render:shots'] },
  // The artifact half of the stray-0 defect (S216, D612): `check:falsy-render` kills the producer in source; this
  // one fails any integer a served page paints on its own unless a declared handle says what it counts. The
  // denominator is `servedRoutes()` through `pageFile()` - the two Worker-rendered routes (/ and /dates, where the
  // operator saw the 0) have no file in dist/client (ADR-0012), so a directory walk would audit the half of the
  // site where the defect lived and call the run clean. Instrument-blind states exit 2 (D117).
  { name: 'check:stray-number', tier: 'yellow', desc: 'no served page paints an integer on its own - an element whose entire own text is one number, comments and script/style excluded - unless it or an ancestor carries a declared handle (data-leaf, data-event-rail, data-status-code), and every handle row names its ruling; the denominator is the served routes, Worker-rendered ones off the render snapshot (S216, D612) - 6 routes, 4 declared integers, 0 findings @measured 2026-12-08', needs: ['render:snapshot'] },
  { name: 'check:stray-number:selftest', tier: 'yellow', desc: 'the stray-number gate can still fail (15 cases @measured 2026-12-08 by `node scripts/check-stray-number.mjs --selftest` (15 cases, 0 wrong): 5 plantings named - the shipped bare 0 at the top of a date row re-planted, a bare 0 in a wrapper div, an unlabeled count, a bare year, and a declared handle stripped off its number - plus 7 controls (declared leaf, declared status code, numbers in comments, in script, beside words, in attributes, and split by markup so the walker reads "1 2" not "12") and 3 instrument assertions: the planted set is the served set incl. the Worker-rendered half, every handle row names a ruling, and the shipped pages\u2019 integers are all SEEN and declared (a parser matching no tags finds none and cannot be trusted green)', needs: ['check:stray-number'] },
  // Round 9 §4 (composition brief 2026-12-09, operator-confirmed): G4. Exactly one tonal mass per route -
  // D89's band as the anchor it was reserved to be - carrying the next date, the venue and one accent-on-ink
  // control; the footer keeps its ink fill as the exit (D115) and small bg-ink controls stay controls (D139).
  // Reads the served pages, so it needs the snapshot for the Worker-rendered half; the band's date is held
  // against the page of record the way the hero's is (D340).
  { name: 'check:tonal-mass', tier: 'yellow', desc: 'G4: exactly one tonal band per ruled route (/, /dates, /join, /chat), carrying the next date (a painted <time> the page of record prints), a venue handle and one accent-on-ink control; no second ink mass on paper (the footer exit D115, the skip link and small controls are chrome); an unruled route carrying a band is itself the finding', needs: ['render:snapshot'] },
  { name: 'check:tonal-mass:selftest', tier: 'yellow', desc: 'the tonal-mass gate can still fail (15 cases @measured 2026-12-09 by `node scripts/check-tonal-mass.mjs --selftest` (15 cases, 0 wrong): 9 plantings named - two bands on a ruled route, no band at all, a band with no painted date, a band naming a date the record does not print, a second bg-ink mass on paper, a band with no venue handle, a band with no accent control, the band handle disagreeing with its painted date, and an unruled route carrying a band - plus 3 controls (the shipped pages, the band primary re-painted to the accent, a bg-ink control on paper) and 3 instrument assertions: the ruled table cites its rulings, the denominator covers the ruled four incl. the Worker-rendered half, and the shipped band census is read (a parser matching no tags finds no bands and cannot be trusted green)', needs: ['check:tonal-mass'] },
  // MS50 (S130, D514): the state a calendar running out produces. `check:schedule-window` proves the page prints
  // exactly the rows the window rule lists; it cannot prove that a page with NOTHING to print still says
  // something. Reads the rendered pages, so it needs the snapshot; the selftest renders the all-past artifact
  // itself with the frozen clock (`render-snapshot.mjs --today 2027-01-01` -> `frozenToday()` in
  // src/lib/event-window.mjs), so every planting is a mutation of a real page rather than a paraphrase.
  // Cost @measured 2026-11-30 by these steps (Linux native, Node 24.22.1): 0.1s gate, 2.3s selftest (one render).
  { name: 'check:empty-window', tier: 'red', desc: 'when the window holds no date, / and /dates answer with the club record - the cadence on the page of record, the platforms that post a date, the venue and the person to ask, both standing group exits at one weight - rather than with a sentence about the calendar being empty; the state block carries 2 or more data-answer-block elements; no upcoming surface prints a date behind today (MS50, S130, D514; MS69, S156, D550)', needs: ['render:snapshot'] },
  { name: 'check:empty-window:selftest', tier: 'red', desc: 'the empty-window gate can still fail (16 cases, 0 wrong @measured 2026-12-03 by `node scripts/check-empty-window.mjs --selftest`: 2 clean controls off the real all-past render (/ and /dates) and 14 plantings - exits deleted, one exit demoted to prose, one exit made primary, the block declaration stripped, the notice deleted, the status word reverted to Nothing scheduled, the answer title reverted to No date is on the calendar yet, an emptiness clause slipped into the /dates platform introduction, the / answer cut back to the ring alone, the /dates answer cut back to the ring only (platforms, venue, contact and exits stripped), a date inside the notice, a row behind the clock, the notice painted while a date is ahead', needs: ['check:empty-window'] },
  // The operator's merge condition of 2026-12-02 (**S152**, **D545**): calendar content must degrade gracefully,
  // demonstrated before any merge. Every other calendar gate audits ONE state on ONE surface; this one sweeps
  // the clocks the rules can actually produce and asks the question none of them ask - did the surface ANSWER,
  // and is every date it printed a date. The demo behind it (`npm run demo:calendar-states`) mutates the tree
  // and costs 13 builds and 102 Firefox loads @measured 2026-12-02 by the run's own printout, so it stays outside
  // `verify` (D269, the same reason as `review:render`); this sweep is the cheap non-mutating half: no browser,
  // one artifact, six renders - 1.17s wall / 0.99s user @measured 2026-12-02 by
  // `/usr/bin/time -f "%e s wall, %U s user" node scripts/check-calendar-degradation.mjs` (rig load 5.98/16cpu).
  { name: 'check:calendar-degradation', tier: 'red', desc: 'the shipped artifact rendered at every clock the window rules can produce (6, derived from the snapshot): every dated surface either prints a date or paints a complete notice, no /past row is dated on or after that clock, every printed data-date is a date the window rules allow at that clock, no printed data-date is a date that does not exist, no empty state says the calendar is empty and every one carries 2 or more data-answer-block elements (MS69, S156, D550), and the snapshot holds no row whose start is not a real calendar date (S152, D545)', needs: ['build'] },
  { name: 'check:calendar-degradation:selftest', tier: 'red', desc: 'the degradation gate can still fail (20 cases + 8 guard assertions, 0 wrong @measured 2026-12-03 by `node scripts/check-calendar-degradation.mjs --selftest`: 19 plantings - empty notice deleted, notice missing its body line, notice missing its status word, the status role stripped, the empty title reverted to Nothing scheduled, the /past empty state saying the list is empty (the surface check:empty-window never reads), the /past and /dates answers cut back to the ring, the /dates state keeping five blocks with every sentence inside them deleted (notice-thin), hero and /dates titles claiming no date while dates sit past the window, a future date printed on /past, a CANCELLED snapshot date printed on /past (behind the clock, so the future rule alone cannot catch it), a /dates row dated past the 8-week horizon, the /past empty notice deleted, a /dates row printed with data-date 2026-13-45, a nav chip carrying 2026-02-29, a snapshot row dated month 13, a snapshot row with no start at all - plus the shipped snapshot as the clean control; the guard assertions prove calendarDate rejects month 13, day 45 and Feb 29 in a non-leap year and that isOpen/publishableRows refuse such a row', needs: ['check:calendar-degradation'] },
  // MS76 (round 6, F1/F2/F6, rulings S177, S178, S179) moved from "what group is this row in" to "what does the
  // rendered page actually say". Three gates, one per defect class, all reading the rendered bytes rather than
  // src/ or content.json (ADR-0012, D512).
  { name: 'check:row-labels', tier: 'red', desc: 'every dated card carries the format word publishedName() gives that snapshot row, the handle and the painted heading agree, the hero card names its role rather than a series word, and no series-group heading reappeared after MS76 flattened the list (was check:row-groups, MS53, S133, D517; re-ruled MS76, S177, D573)', needs: ['render:snapshot'] },
  { name: 'check:row-labels:selftest', tier: 'red', desc: 'the row-label gate can still fail (9 cases, 0 wrong @measured 2026-12-05 by `node scripts/check-row-labels.mjs --selftest`: 2 clean controls - the shipped /dates page and the shipped / hero - and 7 plantings: the row label deleted, a label the site does not own, a label taken from another row, a handle disagreeing with the words painted, a series heading planted back above the list, the hero heading deleted, the hero heading given a series word)', needs: ['check:row-labels'] },
  { name: 'check:prose-join', tier: 'yellow', desc: 'two rules, two denominators: every topic/gloss seam on the page that paints a [data-topic-row] carries a visible separator and a space, the gloss sits inside its own row, no gloss is painted empty or outside a row; and no served route joins two clauses with " - " - the dash rule reads every route, because F14 was quoted from / and /dates, which paint no topic row (MS76 F1, F14, S177, D573; denominator ruled S190, D585) - 31 topic rows on 1 page, 6 served routes scanned, 0 findings @measured 2026-12-06', needs: ['render:snapshot'] },
  { name: 'check:prose-join:selftest', tier: 'yellow', desc: 'the seam gate can still fail (10 cases + the denominator guard @measured 2026-12-05 by `node scripts/check-prose-join.mjs --selftest`: the whole shipped artifact as clean control plus 6 seam plantings - separator deleted, separator unspaced, gloss painted empty, gloss moved before the title, the data-topic-row handle stripped, a gloss painted outside any row - the hyphen-as-dash planting on / and a second one on /dates, a route that paints no topic row, so the widened denominator is proved rather than asserted (S190, D585), and a tight-hyphen guard that must stay silent; the guard asserts the dash denominator equals the served-route list and contains a rowless route)', needs: ['check:prose-join'] },
  { name: 'check:date-order', tier: 'red', desc: 'the dates a page prints come out in the order scheduleWindow() produces - ascending on /dates, descending on /past - and every data-date is a real calendar date (MS76 F2, S177, D573)', needs: ['render:snapshot'] },
  { name: 'check:date-order:selftest', tier: 'red', desc: 'the order gate can still fail (6 cases @measured 2026-12-05 by `node scripts/check-date-order.mjs --selftest`: 2 clean controls (/dates and /past), rows swapped, the list reversed, /past listed oldest-first, and the derivation assertion that scheduleWindow(...).shown is itself ascending', needs: ['check:date-order'] },
  { name: 'check:time-zone', tier: 'red', desc: 'every clock the artifact paints - in a <time> or in body text - carries the zone word src/lib/event-item.mjs declares, no zone rides on an unset hour, no <time> contradicts its own datetime, and no dated card paints an hour with no <time> handle (MS76 F6, S178, D574)', needs: ['render:snapshot'] },
  { name: 'check:time-zone:selftest', tier: 'red', desc: 'the zone gate can still fail (9 cases + the zoneWord() mutation @measured 2026-12-05 by `node scripts/check-time-zone.mjs --selftest`: 3 clean controls, and plantings - the zone deleted from a card hour, the hour moved outside its <time>, an hour in body text with no zone, the zone glued to "time not set", a zone naming a different clock, a datetime contradicting the painted hour', needs: ['check:time-zone'] },
  { name: 'check:claim-link', tier: 'red', desc: 'two claims the artifact has to back: the sentence promising each printed date its own page is true of the anchors beside it (every [data-surface="row"] with a calendar exit links to the URL data/events.json carries for that date, no two rows share one exit, the promise is still worded the way design/copy-index/intents.json (I21) declares it), and no shipped sentence sends the reader to a role the build never names (MS76 F3 + F4, S179, D575; MS76 F11, S187, D582)', needs: ['render:snapshot'] },
  { name: 'check:claim-link:selftest', tier: 'red', desc: 'the claim-to-evidence gate can still fail (14 cases, 0 wrong @measured 2026-12-05 by `node scripts/check-claim-link.mjs --selftest`: the shipped /dates page and the shipped band as clean controls, 8 plantings - an exit rewritten to the group page, an exit deleted, two rows on one URL, a row dated a day the snapshot has no record for, the promise reworded so the needle no longer matches, the row list removed under a live promise, a handle disagreeing with its own row, the band\u2019s host line restored to "Ask for the host" and a "Contact the coordinator" line planted in it - one exemption guard (the band naming the published contact stays silent) and 2 derivation assertions: I21 still declares the needle this gate searches, and every publishable row carries its own distinct page)', needs: ['check:claim-link'] },
  { name: 'check:prose-repeat', tier: 'yellow', desc: 'no run of 2 or more consecutive body sentences ships verbatim on 2+ routes unless an intent row declares every route it sits on, and no alsoOn names a route the artifact does not paint (MS76 F7, S182, D578)', needs: ['render:snapshot'] },
  { name: 'check:prose-repeat:selftest', tier: 'yellow', desc: 'the repeat gate can still fail (8 cases, 0 wrong @measured 2026-12-05 by `node scripts/check-prose-repeat.mjs --selftest`: the shipped artifact as clean control plus 5 plantings - the how-it-works card injected back into /dates, the / + /join policy pair undeclared, that pair declared with the ruling blanked, /join stripped of the sentence its row still declares, the `state` field deleted from a state-conditioned alsoOn - and 2 guard assertions: the run finder finds a 2-sentence run and not a single shared sentence, and every exact sentence on 2+ routes is declared by a row naming every route)', needs: ['check:prose-repeat'] },
  { name: 'check:thread-groups', tier: 'yellow', desc: 'every /chat topic sits under the bucket data/thread-groups.json puts it in; no row is painted outside a bucket, no bucket is unnamed, no heading names a bucket the record does not define, and every signed topic has exactly one home (MS54, S139, D522)', needs: ['render:snapshot'] },
  { name: 'check:thread-groups:selftest', tier: 'yellow', desc: 'the bucket-grouping gate can still fail (15 cases: the shipped artifact as clean control, plus 9 markup plantings - grouping flattened to one list, a row with no heading above it, a heading deleted, a heading naming an unratified bucket, two headings swapped, a count that lies, an empty bucket, one topic printed under two headings, buckets printed in an undeclared order - and 5 record plantings: ratification deleted, a topic left unbucketed, a bucket naming an unpublished topic, one topic in two buckets, the vocabulary emptied)', needs: ['check:thread-groups'] },
  // Round 10 (§4, S222/D622): the text-layer gates. The round's defects were in the RENDERED TEXT STREAM,
  // invisible to every class/href-reading gate that stayed green through all of them; these five read the
  // served pages the way a visitor's eyes concatenate them. W1-W3 were demonstrated red on the pre-fix tree
  // before the fixes landed; all five are green on the finished pages.
  { name: 'check:word-boundary', tier: 'yellow', desc: 'W1: every rendered text stream carries its words separated - no camel join ([a-z][A-Z]), no digit-unit join ([0-9][a-z]), no preposition welded to a state word (at Today), no arrow glued to the word before it - read off every element\u2019s own text and every container\u2019s flow on every served route (round 10 \u00a74, S222/D622) - 6 routes, 0 findings @measured 2026-12-10', needs: ['render:snapshot'] },
  { name: 'check:word-boundary:selftest', tier: 'yellow', desc: 'the word-boundary gate can still fail (28 cases @measured 2026-12-10 by `node scripts/check-word-boundary.mjs --selftest` (28 cases, 0 wrong): 13 plantings named - the rounds own defects (at Today, CostFree, 13threads, Dates19, tab\u2192) and their shapes in fresh clothing, widened in round 11 (af5eabe); the 19-case count this row carried was stale the day that widened it - plus 15 controls incl. the allowlisted weekday/month vocabulary, a block boundary as a newline, and the shipped artifact as the clean control', needs: ['check:word-boundary'] },
  // Round-12 §6 W1 (`check:artifact-strings`): the all-artifact superset of the word-boundary gate above. The
  // same four text-boundary families, read off every artifact class the round's §0 rule names — HTML routes,
  // events.ics, JSON-LD, og/twitter tags, alt text — plus the fifth family the round found where word-boundary
  // does not look: a colon welded to the link it introduces ("RSVP on:See this date…"), which survives a curl
  // concatenation and reads 0 under §8's acceptance only when the label is gone. Two scan models, both measured
  // in the script header: the four boundary families read the block-aware flow (a naive tag-strip floods 16-119
  // false camel "findings" per route — block joins like "club|Schedule"), the colon family reads the
  // concatenated stream (the one model under which the weld survives, and the only hit it returns on the
  // shipped artifact is the /dates label this round removes). W1 reuses check-word-boundary's walker and
  // allowlist so the text-flow logic has one home; the selftest plants each family in each class and reads the
  // shipped artifact as the clean control. It needs the render snapshot because `/` and `/dates` are
  // Worker-rendered (ADR-0012) and read off .design/rendered, and render:snapshot needs build (D633).
  { name: 'check:artifact-strings', tier: 'yellow', desc: 'W1 (round-12 §6): a defect closes only when the string or shape is absent from EVERY build artifact — the concatenation families (camel-join [a-z][A-Z], digit-unit-join, letter-digit-join, colon-letter :[A-Za-z], arrow-glued, prep-slot) read off every served route (block-aware flow for the four boundary families, the concatenated stream for the colon weld), events.ics values, JSON-LD strings, og/twitter content and alt text — 6 routes + ICS + JSON-LD + og + alt, 0 findings @measured 2026-12-10 by `node scripts/check-artifact-strings.mjs`', needs: ['render:snapshot'] },
  { name: 'check:artifact-strings:selftest', tier: 'yellow', desc: 'the artifact-strings gate can still fail (22 cases @measured 2026-12-10 by `node scripts/check-artifact-strings.mjs --selftest` (22 cases, 0 wrong): 13 plantings named — the rounds own defects (CostFree, Dates19, 13threads, tab→, at Today) and the round-12 colon weld in its shipped shape (`<span>RSVP on:</span><a>See this date`), each family also planted in an ICS value, a JSON-LD string, an og tag and an alt — plus 9 controls incl. the label-gone exit line, a prose colon with its space, a URL/mailto, an ICS URL invite code, and the shipped artifact across every class as the clean control', needs: ['check:artifact-strings'] },
  // Round-12 §6 W2 (`check:artifact-parity`) and W6 (`check:chrome-parity`): the two gates of the round
  // that round 10's parity pair could not see. W2 adds the unhandled fact rows — the particulars <dl>'s
  // dt/dd pairs carry no data-surface handle, and §1(b)'s defect was the same label rendered with
  // different content on two routes — plus the §0 rule\u2019s cross-surface half (no 12+ word page sentence
  // rides into the ICS DESCRIPTION); the handle-bearing shape parity stays check:component-parity's. W6
  // ends the §4 UNVERIFIED nav/footer item for good: the nav\u2019s words and badge stay check:nav-constant's,
  // the band's presence and text-parity land here, and the freshness note stays check:freshness's
  // declared exception (S212/D607) — masked, so the 404's shorter note is not drift. Both need the render
  // snapshot because `/` and `/dates` are Worker-rendered (ADR-0012), and render:snapshot needs build (D633).
  { name: 'check:artifact-parity', tier: 'yellow', desc: 'W2 (round-12 §6): every dt label two routes each render exactly once must carry byte-identical dd text (the particulars <dl> rows carry no handle — §1(b) diverged there), and no visible sentence of 12+ words on any route may appear in events.ics DESCRIPTION unless src/lib/event-description.mjs composes it for the file (the §0 rule\u2019s cross-surface half; a defect relocated into the feed is not a deletion) — 6 routes + ICS, 0 findings @measured 2026-12-10 by `node scripts/check-artifact-parity.mjs`', needs: ['render:snapshot'] },
  { name: 'check:artifact-parity:selftest', tier: 'yellow', desc: 'the artifact-parity gate can still fail (9 cases @measured 2026-12-11 by `node scripts/check-artifact-parity.mjs --selftest` (9 cases, 0 wrong): 4 plantings named — the round-12 §1(b) Bring divergence itself, a divergent Cost row in fresh clothing, a /join paragraph in the DESCRIPTION, the same string folded across two ICS lines — plus 5 controls incl. the one-slot fix, a data list exempt from the row rule, a label on one route only (no pair), the ICS\u2019s own composed sentence, and a page sentence under the 12-word bar — the shipped 6-route + ICS artifact reads as the clean control', needs: ['check:artifact-parity'] },
  { name: 'check:chrome-parity', tier: 'yellow', desc: 'W6 (round-12 §6): every served route carries a nav and exactly one footer, and the footer text — minus the freshness note, check:freshness\u2019s declared exception (S212/D607) — is byte-identical on every route; the nav\u2019s words and badge stay check:nav-constant\u2019s (one home per rule), so §4\u2019s UNVERIFIED item can never be unverified again — 6 routes, one band each, identical @measured 2026-12-10 by `node scripts/check-chrome-parity.mjs`', needs: ['render:snapshot'] },
  { name: 'check:chrome-parity:selftest', tier: 'yellow', desc: 'the chrome-parity gate can still fail (7 cases @measured 2026-12-10 by `node scripts/check-chrome-parity.mjs --selftest` (7 cases, 0 wrong): 4 plantings named — a route with no band (the §4 item in its literal form), a second band, one band reworded, and a route with a band and no nav — plus 3 controls incl. the differing freshness note masked as not-drift, a comment quoting the band, and the shipped artifact as the clean control', needs: ['check:chrome-parity'] },
  { name: 'check:nav-constant', tier: 'yellow', desc: 'W2: the nav\u2019s rendered text, minus the badge numeral, is byte-identical on all routes; the badge is one element with an aria-label, painted on the same set of routes everywhere (round 10 \u00a74 + \u00a72 D1, S222/D622) - 6 routes, one nav text, badge labelled @measured 2026-12-10', needs: ['render:snapshot'] },
  { name: 'check:nav-constant:selftest', tier: 'yellow', desc: 'the nav gate can still fail (9 cases @measured 2026-12-10 by `node scripts/check-nav-constant.mjs --selftest` (9 cases, 0 wrong): 5 plantings named - the pre-fix string variants ("Dates Today" vs "Dates 9 Dec"), an unlabelled numeral, two badges, a badge on one route only, a route with no nav - plus 4 controls incl. the empty-calendar state and a comment quoting an old variant, and the shipped artifact as the clean control', needs: ['check:nav-constant'] },
  { name: 'check:component-parity', tier: 'yellow', desc: 'W3: a component surface rendered on 2+ routes shares one shape (tag sequence with class attributes, inter-node whitespace) and one fact renders byte-identically - read by the data-surface handle, the interface the tree rules (D173) (round 10 \u00a74, S222/D622) - 6 routes, 10 instances, 0 findings @measured 2026-12-10', needs: ['render:snapshot'] },
  { name: 'check:component-parity:selftest', tier: 'yellow', desc: 'the parity gate can still fail (7 cases @measured 2026-12-10 by `node scripts/check-component-parity.mjs --selftest` (7 cases, 0 wrong): 3 plantings named - the round\u2019s own two (the <dl> stacked on one route and inlined on another; the meeting module\u2019s stamp-vs-sentence split) plus a shape divergence in fresh clothing - and 4 controls incl. row data across different dates (data, not chrome), and the shipped artifact as the clean control', needs: ['check:component-parity'] },
  { name: 'check:no-duplicate-block', tier: 'yellow', desc: 'W4: no rendered paragraph over 8 words appears twice on one route, no link target appears twice in <main> under one label, and exactly one "Add to a calendar" paints per page (round 10 \u00a74 + \u00a76, S222/D622) - 6 routes, 0 findings @measured 2026-12-10', needs: ['render:snapshot'] },
  { name: 'check:no-duplicate-block:selftest', tier: 'yellow', desc: 'the duplicate-block gate can still fail (9 cases @measured 2026-12-10 by `node scripts/check-no-duplicate-block.mjs --selftest` (9 cases, 0 wrong): 3 plantings named - a paragraph twice on one route, one href under one label twice in <main>, the calendar link painted twice - and 6 controls incl. row data, prose-embedded anchors, different labels for one destination, and the shipped artifact as the clean control', needs: ['check:no-duplicate-block'] },
  { name: 'check:footer-mass', tier: 'yellow', desc: 'W5: the band is a colophon - \u2264 8 interactive elements on every route; the 25% word ratio is MEASURED not enforced, a recorded deferral with its target (the ratio cannot hold without deleting operator-ruled footer copy: MS44 standing facts, MS49 data note, D616 named contact, D394 legal sentence) - trigger in the script header (round 10 \u00a74, S222/D622) - 6 routes, 5 interactive each, worst word share printed @measured 2026-12-10', needs: ['render:snapshot'], waiver: { trigger: 'the operator rules on the footer ceiling or re-homes band links - the band paints 10 on every route, the two over the ceiling being operator-ruled routes added after the ceiling was set (/about, /method, /resources at e56cc86; /conduct at MS75), so cutting links or raising the ceiling needs the operator, not a delegate edit' } },
  { name: 'check:footer-mass:selftest', tier: 'yellow', desc: 'the footer gate can still fail (6 cases @measured 2026-12-10 by `node scripts/check-footer-mass.mjs --selftest` (6 cases, 0 wrong): 3 plantings named - a ninth exit, form controls pushing the band past eight, a page with no band - and 3 controls incl. exactly-eight-is-legal and a comment quoting the old fat band, and the shipped artifact as the clean control', needs: ['check:footer-mass'], waiver: { trigger: 'the operator rules on the footer ceiling or re-homes band links (same trigger as check:footer-mass)' } },
  // dist/ exists only after `build`, and both of these read the artifact rather than the source.
  // The built half of the topic-archive gate (S089, D465): the source half cannot see what the prerenderer
  // emitted, and the component is the thing that can put an evidence date, a channel name or a snowflake into
  // a public byte. Scopes and their measurements are written out at the top of the script: ids are hunted
  // through every built text byte, every other private string through the page the archive renders, and a
  // member mention through the visible text of every built page - because a raw-byte mention rule fires on
  // `@measured` in an author comment and on `@__PURE__` in a minified bundle, which are shapes, not people.
  // Cost @measured 2026-11-21 by this step (Linux native, Node 24.22.1): 0.08s over 20 built text files.
  { name: 'check:thread-topics:dist', tier: 'red', desc: 'no channel id, message id, evidence date, channel name, alias or @mention from the topic archive reaches a built byte, and the page under #threads paints the whole ratified set (S089, D465)', needs: ['build'] },
  { name: 'check:deploy', tier: 'red', desc: 'the built artifact is deployable on the apex', needs: ['build'] },
  // One host, asserted in four places (astro.config `site`, config.json `seo.canonical`, the shipped
  // robots.txt Sitemap line, every canonical/og/twitter tag). A stale host in a shipped artifact is a
  // rebrand defect no other gate sees (D261): robots.txt named the apex being retired while the sitemap
  // itself was correct.
  { name: 'check:site-host', tier: 'yellow', desc: 'the artifact names one host about itself: robots, sitemap locs, canonical, og, twitter', needs: ['build'] },
  // The D672 seam (ADR-0014): the per-host og:image rewrite lives in a POST-BUILD wrapper around the
  // adapter-generated entry plus assets.run_worker_first in the generated config. Both halves die
  // silently otherwise — the adapter regenerates the entry and the seam is gone, or a route is added
  // prerendered while the worker-first list keeps the remembered list — and either death ships a card
  // naming the build-time host on a host that is not it. This gate reads the seam against the manifest.
  { name: 'check:ogimage-rewrite', tier: 'yellow', desc: 'the per-host og:image seam survived the build: wrapper present with the canonical host config asserts, run_worker_first covering every prerendered route read from the build manifest (D672 pull, ADR-0014)', needs: ['build'] },
  { name: 'check:ogimage-rewrite:selftest', tier: 'yellow', desc: 'the ogimage-rewrite gate can still fail (4 plantings: the seam lost to an adapter regeneration, a stamped canonical host config has since retired, run_worker_first gone from the generated config, a prerendered route the worker-first list no longer covers; plus the clean control — the shipped seam)', needs: ['build'] },
  // One claim, two machines: D404 put a `noindex,nofollow` meta tag on `/past` while its shelf is empty, and
  // the sitemap still published a `<loc>` for it @measured 2026-11-18 — `grep -c past dist/client/sitemap-0.xml`
  // printed 1 beside a page printing noindex. `check:site-host` compares the host of every `<loc>`, not which
  // routes the sitemap may name at all, so the pair had no detector (D245’s class: parts of one artifact
  // disagreeing while every gate reading them stays green). `src/lib/index-rules.mjs` is the one home both the
  // page’s meta tag and `astro.config.mjs`’s sitemap filter read.
  { name: 'check:indexable', tier: 'yellow', desc: 'a route that prints a noindex meta tag is not a route the sitemap lists, and every route NOINDEX_ROUTES forbids is built and marked', needs: ['build'] },
  { name: 'check:indexable:selftest', tier: 'yellow', desc: 'the indexability gate can still fail (3 plantings: the sitemap naming a self-forbidding page, a forbidden route whose page lost its meta tag, a forbidden route the build never emits; plus the clean control)', needs: ['build'] },
  // Round-14 §1 (2026-12-11, docs/brief-round-14-2026-12-11.md): three vintages on one origin — fresh
  // pages, a tokens.json dated today, an events.ics whose DTSTAMPs were four weeks old — and no gate could
  // see it. Every artifact now carries the build's stamp (HTML meta, ICS X-BUILD, tokens.json build field,
  // sitemap comment, all read from the one file scripts/build-origin.mjs computes); this gate collects them
  // and fails a mixed set, a dirty-tree stamp, or a stamp that is not HEAD. The name is build-origin,
  // not the brief's check:provenance: that name is taken by D322's age-register gate (one line below).
  { name: 'check:build-origin', tier: 'red', desc: 'every emitted artifact (pages, events.ics, tokens.json, sitemap) carries the one build stamp, equal to git HEAD — the D245 class detector round-14 §0 measured three vintages of', needs: ['build'] },
  { name: 'check:build-origin:selftest', tier: 'red', desc: 'the build-origin gate can still fail (6 plantings: a four-week-old events.ics behind fresh pages, tokens.json with no build field, a page that lost its meta, a sitemap that lost its comment, a dirty-tree stamp, and an artifact set that agrees with itself but not with HEAD; plus the clean control: the shipped artifact)', needs: ['build'] },
  // Round-14 §2 (2026-12-11, docs/brief-round-14-2026-12-11.md): content edits are non-idempotent — each
  // round rewrites from a different draft and silently drops the previous round's accepted wording. The
  // freeze is tests/ratified.json: exact strings a round accepted, each with its route and ruling. Two of
  // the brief's four seed strings do not exist in this repo's lineage (the critic's tree was stale — §0);
  // each row carries the ruling that actually ratified the wording the tree carries.
  { name: 'check:copy-freeze', tier: 'yellow', desc: 'every string in tests/ratified.json — a wording a round accepted, with its route and ruling — is carried by the render; a content edit that drops accepted copy fails on the branch that dropped it (round-14 §2)', needs: ['build'] },
  { name: 'check:copy-freeze:selftest', tier: 'yellow', desc: 'the copy-freeze gate can still fail (one drop per ratified row + one unreadable-route planting per route, each named; plus the clean control: the shipped render)', needs: ['build'] },
  { name: 'check:content', tier: 'red', desc: 'no placeholder, no unsourced claim, no fabricated number, no uncorrectable operator-granted draft ships', needs: ['build'] },
  { name: 'check:content:selftest', tier: 'red', desc: 'the content gate can still fail (33 cases, every planted defect named @measured 2026-12-06 by `node scripts/check-content.mjs --selftest` (33/33 caught), incl. D415\u2019s draft-claim planting and its clean control)', needs: ['build'] },
  // Every section of a built page is a function of three inputs — the reader it is written for, what that reader
  // can do or believe once they leave the section, and the voice register it is written in. The communication
  // reviews (rounds 6, 7, 8) priced LINES of copy against rules about SHAPE — word count, near-duplication
  // (check:content and design/copy-duplicates.json), anchor ceilings, sources, dated surfaces, escapes. None of
  // them ever asked the three questions of a SECTION, so a sentence can pass every one of those gates while
  // changing nothing a reader can do or believe — which is what the operator’s word of 2026-11-19 met:
  // “it feels like fluff … it doesn’t feel authentic or like it’s consistent in communication to our target
  // audience”. This gate reads the built pages through design/dist-pages.mjs against design/copy-contract.json,
  // and it prints the sentences that carry no club fact and no path out as a worklist (S074, D448). The selftest
  // mutates the record and in-memory pages, so the row can go red before anyone builds (D118).
  { name: 'check:copy-contract', tier: 'yellow', desc: 'every section of every built page has a contract naming a reader, a goal and a register; one reader per page unless the shift is declared; the sentences carrying no reader-usable fact do not get more numerous', needs: ['build'] },
  { name: 'check:copy-contract:selftest', tier: 'yellow', desc: 'the copy-contract gate can still fail (18 cases @measured 2026-12-06 by `node scripts/check-copy-contract.mjs --selftest` (18 cases, 0 wrong): 15 plantings - a row deleted, a row renamed away, a row with no goal, a reader nobody declared, an undeclared audience shift, an unfilled letter shipped as sent, the letter missing, a hollow sentence unregistered, an exemption whose needle matches no sentence, a state-conditional heading with no ruling, a variant that never names its state, a variant with no heading, a section painted in a state no row licenses, a row whose section and every variant the build stopped printing, and the same variant licensed by two rows on one page (MS77, S193, D588) - plus 3 clean controls: the shipped tree, a variant declared but not painted on a non-meeting day, and a year-bearing sentence the lexicon must treat as a fact rather than worklist', needs: ['build'] },
  // MS57-MS59 (the operator's ask of 2026-11-30): the site says the same idea on several pages, and no gate
  // could see it. design/copy-index/intents.json authors one row per IDEA with the page that owns it;
  // design/copy-index.mjs re-derives the sentences carrying each idea from the built artifact (D238), and this
  // gate fails when a shipped sentence belongs to no idea, when an idea has two owners, when a page carries an
  // idea its row does not declare, when the generated record no longer matches the artifact, or when drafted
  // copy ships without the operator's signature (D461). It reads the rendered half of / and /dates, so it
  // declares needs: ['build'] and the runner's rule appends render:snapshot (S137).
  { name: 'check:copy-index', tier: 'yellow', desc: 'every shipped body sentence belongs to one intent with one owning page; the generated index matches the artifact; drafted copy has not shipped unsigned (MS57-MS59)', needs: ['build'] },
  { name: 'check:copy-index:selftest', tier: 'yellow', desc: 'the intent-index gate can still fail (35 plantings @measured 2026-12-06 by `node scripts/check-copy-index.mjs --selftest`: an unindexed sentence, two rows for one idea, an owner list, a page carrying an undeclared intent, an evidence sentence deleted from the artifact, an exemption with no ruling, an exemption matching nothing, drafted copy shipped unsigned, the same copy in gloss shape the prose filter cannot read, a shipped row with no evidence at all, a generated status disagreeing with the artifact, a "missing" intent that ships, a band sentence nobody claims, the generated record absent, an unrulinged intent, a carried duplicate with no ruling, an unclaimed date line, a venue line whose surface declares no key, a label claim whose needles match nothing, a label claim naming a row that does not exist, a label claim with no ruling, a label exemption with no ruling, a label exemption matching nothing, a soleSurface row that also declares an alsoOn, sole-surface copy painted on a second route, and a duplicated idea whose row does not claim soleSurface (caught by the ownership rule alone), and the seven metadataOnly plantings S174/D569 made measurable - a phrase declared metadata-only painted on a built page, the phrase missing from a declared slot on a declared route, a claim whose phrase is nowhere in the artifact, an exemption with no ruling, an exemption covering a route whose slot already carries the phrase, a claim with no ruling, a claim naming a route the build does not emit, a claim naming a slot the generator cannot read and an exemption covering a slot the claim never declares; plus the shipped artifact as the clean control — 36 cases, 0 wrong', needs: ['build'] },
  // MS86's proof-line instruments JOINED the set in the operator's next round: D678 deferred them to it
  // ("joining `verify` is a gate-set change the add-a-gate skill governs, left to the operator's next
  // round"), and goal mxrth8g2's criterion 6 (2026-12-17) is that round. Scheduling per D118's table and
  // D633's class: `check:proof-line` reads `/` off the render snapshot and the committed snapshot, so it
  // declares `needs: ['build']` and the runner's rule (S137) appends `render:snapshot`; both selftests are
  // offline and in-memory (fixture HTML over planted snapshots - neither's clean control reads an on-disk
  // artifact, the D633 check), so neither owes a needs and they ride the pre-build wave. This comment was
  // the audit's stated reason for the exclusion when they rode the round as named instruments; the
  // promotion record is D681.
  { name: 'meetup-proof-harvest:selftest', tier: 'red', desc: 'the harvest parser can still fail (8 cases, 0 wrong @measured 2026-12-23 by `node scripts/meetup-proof-harvest.mjs --selftest`: 7 plantings - members missing, rating missing, ratingsCount missing, founded missing, an empty page proving nothing, a malformed rating refused, a malformed ratingsCount refused - plus the clean control, a complete snippet parsing all four figures; offline fixtures, no network)' },
  { name: 'check:proof-line', tier: 'red', desc: 'the proof line paints only what the committed snapshot proves (MS86, D678, Rule 0 in gate form): every painted figure equals data/meetup-proof.json\u2019s figure, every painted figure span carries the snapshot\u2019s fetchedAt in data-fetched, a tombstoned snapshot paints no line, a figure the snapshot cannot prove paints nowhere, and the D265 member count paints on no page near the line - 0 findings over the served routes @measured 2026-12-17 by `node scripts/check-proof-line.mjs`', needs: ['build'] },
  { name: 'check:proof-line:selftest', tier: 'red', desc: 'the proof-line gate can still fail (18 cases, 0 wrong @measured 2026-12-23 by `node scripts/check-proof-line.mjs --selftest`: 16 plantings each named - no cluster paints against a healthy snapshot, a proven figure absent, the ratings count absent and defaulted (third cell), a defaulted figure, a stale data-fetched, an undated cluster, a figure outside the cluster, a tombstone whose cluster still paints, a stray figure against a tombstone, the D265 member count painted inside and outside the cluster, a founding figure outside the cluster and tenure handle, and a rating inside the tenure handle - plus 2 clean controls: the shipped cluster against a healthy snapshot and a no-cluster page against a tombstone; in-memory, so no needs)' },
  // MS44 (S119, the operator's walk of 2026-11-26): "which sentence sits in which box" is a claim prose cannot
  // hold. copy-contract.json owns WHY a section exists (reader, goal, register); design/section-scope.json owns
  // WHAT MAY BE PAINTED IN IT. This reads the built artifact against that record: a declared region that no
  // longer exists, a section with no record row, a paragraph registered to a subject that is not its section's,
  // a truncation whose overflow affordance is not the last child or carries no control weight, a date surface
  // with copy before its rail, and an exemption that matches nothing are all build failures.
  { name: 'check:section-scope', tier: 'yellow', desc: 'every paragraph on every built page is registered to the section painting it; every region names one subject; a truncated region ends with a control-weighted affordance; every date surface puts its rail before its copy (MS44 R1-R4)', needs: ['build'] },
  { name: 'check:section-scope:selftest', tier: 'yellow', desc: 'the section-scope gate can still fail (30 cases @measured 2026-12-06 by `node scripts/check-section-scope.mjs --selftest` (30 cases, 0 wrong): 20 plantings - an unregistered paragraph, a stale register row, a row registered to the state the page is NOT painting, a paragraph unregistered inside the empty-window state, an off-subject paragraph, an uncovered section, a declared swap region missing while its partner is missing too, an overflow that is not last, an overflow without control weight, the two-word venue label the build stopped painting, the MS52 count moved out of the stack control into a bare line, the stack control no longer last in the card, rail after copy, rail missing entirely, an exemption matching nothing, a handle-registered line the card stopped painting, a line inside a handle-registered region carrying neither a handle nor a needle, and a record row with neither a needle nor a handle (MS77, S193, D588), the MS78 pointer demoted to a quiet link (R2-overflow-not-control) and the count moved out of the ask row into a trailing line (R2-overflow-not-control) (MS78, S194, D589) - plus 10 clean controls: the fixture, the shipped artifact, both painted states of the hero/notice swap, the registered label row, the two handle controls, the MS52 stack anchor, the pointer nested inside the card ask row and an ask row carrying no pointer at all, a handle row whose venue changed with the calendar, and the same handle row on a different venue', needs: ['build'] },
  // What shipped on /schedule: `club\u2019s` painted literally, at every width, through a green `verify`.
  // This reads the bytes a reader sees (page text, `<meta>`, and the attributes a screen reader speaks) plus
  // the rendered-text context of every `.astro`/`.svelte` source, because the same bytes are correct inside a
  // string literal. `dist/client/events.ics` is out of scope by design - RFC 5545 escapes with backslashes.
  { name: 'check:escapes', tier: 'red', desc: 'no escape sequence reaches a reader: built text and meta, and template text at the source', needs: ['build'] },
  // The page half of the same rule: `data-date` handles off the built page against `scheduleWindow()`'s plan,
  // plus the requirement that a page hiding dates says so and offers `/events.ics` (D238).
  { name: 'check:schedule-window', tier: 'red', desc: '/dates prints exactly the windowed dates the rule module lists, in order, and names what it left out', needs: ['build'] },
  // The other end of the RSVP rule: `check:rsvp` proves the inputs, this proves the bytes. Recomputes each
  // cluster from `signUpPaths()` and fails a painted page that disagrees with the resolver (D272).
  { name: 'check:rsvp-page', tier: 'red', desc: 'every printed date carries one sign-up cluster, and that cluster matches what signUpPaths() returns for it against both event snapshots; no headcount is painted on the page, in digits or in words, that src/content.json does not source (D265, D406)', needs: ['build'] },
  // The ruled link ceiling, now in its own gate (MS81, S209, D604). R1(a) 2026-11-16 ("no page on the site
  // exceeds 6 absolute URLs outside its own <footer>") re-denominated to HOSTS by MS76 (S181, D577) and closed
  // as the rule by the operator on 2026-12-07 (S199, D594). Enforced from inside check:rsvp-page until this
  // round, which is the two-homes defect AGENTS forbids: a rule copied into a gate named for something else,
  // plus a probe that printed the numbers and exited 0 whatever they said. One home now; design/link-ceiling.mjs
  // renders these numbers and counts nothing (S209).
  { name: 'check:link-ceiling', tier: 'yellow', desc: 'no served page paints more than 6 destinations (hosts) outside its own exit band; the denominator is the served routes (/, /dates read their render snapshot), the boundary is the footer, and a page with no band or a short denominator is refused as instrument-blind (S181, D577, S199, D594; S191/D586, S203/D598)', needs: ['build', 'render:snapshot'] },
  { name: 'check:link-ceiling:selftest', tier: 'yellow', desc: 'the ceiling gate can still fail (10 cases @measured 2026-12-08 by `npm run check:link-ceiling:selftest`: a 7th host, a planted host whose href is not the first attribute, a page with no exit band, a denominator short by a Worker-rendered route, a denominator with no absolute anchor, and 5 clean controls - reused hosts, a repeated URL, band-internal hosts, same-origin anchors, the shipped artifact)', needs: ['check:link-ceiling'] },
  // The service audit of 2026-12-17 (the reviewer's Round 20) P0-1 detector: every rendered RSVP
  // destination, fetched over the network, holds the date the page prints. The live half is OUTSIDE
  // verify (it cannot answer without the network; verify must run offline on a fresh clone — the
  // D73 class, reason in AGENTS.md); this fixture selftest is offline and rides verify, so the
  // detector cannot quietly stop being able to fail.
  { name: 'check:link-integrity:selftest', tier: 'red', desc: 'the link-integrity gate can still fail (12 cases, 0 wrong @measured 2026-12-18 by `node scripts/check-link-integrity.mjs --selftest` (12 cases, 0 wrong): verdict level — 4 plantings each named (the ghost record (the page renders 19 Dec, the destination holds 9 Dec), an RSVP path with no date context, an unreachable destination reported unverified rather than mocked green, and an empty denominator) plus 2 clean controls (a past event whose destination still holds its date, and the shipped shape of matching links); parser level, re-derived after ruling 7 (2026-12-18) moved the dated-door class from the club calendar to Meetup — a `meetup-date` door scans with its rendered date, a `calendar-event` door still scans (the MS76 class kept armed), a standing group door does not scan, the Meetup shell\'s single `<time dateTime>` reads its date, conflicting `<time>` instants name no date, and the LD+JSON Event reader still reads) — live probe PASS the same day: 7 rendered pages, 2 per-date doors, 1 distinct destination, 1 fetched, dates agree' },
  // The service audit of 2026-12-17 (the reviewer's Round 20) P0-2 instrument: the article-named
  // count view (`feed: N, rendered: M`) over check-feed-truth's imported verdict — the rule's home
  // stays W7(d)/(e) there (one home per rule); this gate adds the sample size a reviewer's
  // acceptance item asks for. Offline: the feed artifact + the rendered page + the zone clock.
  { name: 'check:calendar-parity', tier: 'red', desc: 'the page and the feed answer with one count (the service audit\u2019s P0-2, MS84): the rendered upcoming count equals the feed\u2019s upcoming VEVENT count, sample size printed (`feed: N, rendered: M`); the set-level rule is held by check:feed-truth W7(d)/(e), imported not reimplemented (S238/D676 name the source of truth)', needs: ['build', 'render:snapshot'] },
  { name: 'check:calendar-parity:selftest', tier: 'red', desc: 'the parity gate can still fail (6 cases, 0 wrong @measured 2026-12-17 by `node scripts/check-calendar-parity.mjs --selftest` (6 cases, 0 wrong): 4 plantings each named — the feed ahead of the page, the page ahead of the feed, a past VEVENT excluded from the count and named, an unreadable page red rather than skipped — plus 2 clean controls (equal counts, and the zero state))', needs: ['build', 'render:snapshot'] },
  // The page half of the join rule (S033, D303): every channel the resolver lists is painted on /join, in
  // canonical order, under a heading for its kind, at a URL its platform can have, with a stamp under 60 days;
  // nothing is painted that the resolver does not have. It reads `dist/`, so it waits for `build` (D118).
  // The artifact side of the same rule: walk every emitted page, and require the set that prints a date to be the
  // set a ruling names. It reads `dist/`, so it waits for `build` (D118).
  { name: 'check:dated-surfaces', tier: 'red', desc: 'the pages that print a calendar date are exactly the ones a ruling names (D218, `/dates` alone since D306), each with a data-date handle; no other built page prints a date, year-bearing provenance included; the nav’s subordinate date is chrome and must be a date /dates actually prints (D311, widened by MS77/S193 from “the first line” to “a line of the record”, because a finished-today row stays on /dates while the headline moves on); and every clock the artifact paints is checked against the instant the snapshot records — the relative word (“Today”/“Earlier today”) must match that instant, the hero’s heading must name the role that instant gives it, and neither the hero nor the chip may call a meeting whose settled end has passed “next” (MS77, S193, D588)', needs: ['build'] },
  // Which register each "how current is this" line uses (S042, D322): an age inside 30 days, the calendar
  // date beyond it, produced by the one function in `src/lib/provenance.mjs`. The read's D6 found the site
  // running both registers at once; this is the detector that keeps them from drifting back apart.
  { name: 'check:provenance', tier: 'yellow', desc: 'every provenance line in the artifact uses the one ruled register for its age — relative inside 30 days, absolute beyond — and no component computes its own age outside src/lib/provenance.mjs (D322)', needs: ['build'] },
  { name: 'check:join', tier: 'red', desc: 'every way in on /join is a channel joinChannels() returns, in canonical order under its kind, named in visible words, at a stamped URL, and the page prints no date; no invented channel, no empty kind heading, no blind link past 60 days', needs: ['build'] },
  // The artifact half of the same rule: every route the build emits (read off `dist/`, never remembered, D117)
  // closes with the band, on the ratified ground, offering at least two paths out. It reads `dist/`, so it waits
  // for `build` (D118). Cost @measured 2026-11-14 by this step: 0.21s.
  { name: 'check:page-exit', tier: 'yellow', desc: 'every page the build emits ends with the exit band on the ink ground, offers at least two paths out, links home, and its band nav never repeats a path the page\u2019s own nav already carries (D407)', needs: ['build'] },
  // The name surfaces of every emitted page: the nav label is the chosen name, and the <title>, the exit-band
  // link and the page's own opening block have to say it too (D309). Routes are read off `dist/`, never
  // remembered (D117). It also prints an alias census - every other label the artifact attaches to an internal
  // route - as information, because prose is allowed to describe a page without naming it.
  { name: 'check:naming', tier: 'yellow', desc: 'one name per page in the four surfaces a visitor navigates by: nav, title, exit band and the page’s own opening block; a nav label with no page behind it fails; nothing sits above a page’s first heading and no page wears another page’s h1 as its own h2 (S040)', needs: ['build'] },
  // Every emitted page: exactly one h1, and a ladder that never skips a level (S040). Routes are read off
  // `dist/`, never remembered (D117), and the ladder itself is printed so a reviewer sees the shape.
  { name: 'check:outline', tier: 'red', desc: 'one h1 per built page and no skipped heading level (an h1 -> h3 jump, a second h1, a page starting at h2, an empty heading), and every page carries a skip link as its first anchor aimed at its own <main id> (WCAG 2.4.1, 2026-11-23)', needs: ['build'] },
  // Every link that leaves the site (S041, D317): rel carries noopener, "opens in a new tab" lives only in the
  // sr-only span, no platform is named twice in one accessible name, and the club's own routes never open a new
  // tab. Counts are printed from the artifact so a reviewer sees the census, not just the verdict.
  { name: 'check:ext-links', tier: 'red', desc: 'every outbound anchor: rel carries noopener, opens in a new tab, "opens in a new tab" only in an sr-only span, no platform named twice in one accessible name, no club route painted target=_blank, and no anchor whose scheme is not https except the two named exceptions mailto: and tel: (S041, D317; the scheme denominator is MS76 F9, S180, D576). The denominator is every SERVED route, not every file `dist/client` contains - `/` and `/dates` are Worker-rendered (ADR-0012) and have no file in the artifact, so a directory walk audits 4 pages while the site serves 6 (**S191**, **D586**); a served route with no readable page is a finding, not a skip - 6 served routes (2 Worker-rendered), 41 outbound anchors, 41 qualified, 0 findings @measured 2026-12-06 by `node scripts/check-ext-links.mjs`', needs: ['build'] },
  // Every call to action on every built page sits in a block the page declared as its context (MS41, S090, D467).
  // The operator's letter named one button on `/chat`; the census in `docs/research/discord-invite-ux-2026-11-20.md`
  // found the class: 43 actions on 6 built pages, none with declared context, and a proximity window fails **none**
  // of them because nav, lede and exit band flatter every control they surround. So the rule is a declared block
  // (`data-cta-block` + `data-cta`) whose words must name the destination, the ask, and — for a standing exit — the
  // thing the visitor enrols in. The vocabulary and the walk live in `design/cta-rules.mjs`, shared with the probe
  // that prices it (`design/cta-inventory.mjs`), so a review letter and a red gate cannot quote different numbers
  // (D264). The selftest plants whole fixture pages in `.design/tmp-cta-context/` and reads no `dist/`, so it can go
  // red before anyone builds (D118); the gate reads the artifact, so it waits for `build`. The artifact census is
  // printed on a green run (pages, actions by kind, blocks) because "green" alone is not a measurement (D144).
  // Cost @measured 2026-11-21 by this step (Linux native, Node 24.22.1, 6 pages, rig load 10/16cpu): 0.07s gate, 0.06s selftest.
  { name: 'check:cta-context:selftest', tier: 'red', desc: 'the call-to-action context gate can still fail (19 cases @measured 2026-12-05 by `node scripts/check-cta-context.mjs --selftest` (19 cases, 0 wrong): 16 planted pages - an undeclared action, an id with no registry row, an href contradicting its own id, no block, a block declared for another destination, a block that is the label with air around it, a block that swallows the page, a block naming no destination, a block naming no ask, a calendar control naming the calendar and no ask (MS76 F12, S186, D581 - the guard on the `sign up`/`rsvp` words the `calendar-event` row now carries), an invite that hides that it enrolls you in a server, a venue-map anchor still on the retired geo: scheme, one pointing at a different provider, one with no block declaring it, a vacuous exemption named by id and a platform or join row with no registry id - plus 2 clean controls (an action inside a block that names it, the ruled maps anchor in a block that names the venue) and the fraction guard' },
  { name: 'check:cta-context', tier: 'red', desc: 'every call to action on a built page names a registry destination whose row the printed href matches, and sits in an element declaring data-cta-block for that id which says in words where it leads, what the visitor does there, and what it enrols them in; a platform or /join row with no registry id fails, and so does an exclusion that matched nothing on the artifact (S090, D467)', needs: ['build'] },
  // One focus ring for the whole site, asserted in the stylesheet it ships in (S043, D328). The selftest plants
  // on in-memory CSS and HTML, so the rule can go red before anyone builds (D118); the gate reads the shipped
  // stylesheet, so it waits for `build`. Cost @measured 2026-11-15 by this step: 0.06s gate, 0.07s selftest.
  { name: 'check:focus:selftest', tier: 'red', desc: 'the focus gate can still fail (14 cases: 6 plantings — an authored outline:none, outline:0, outline-style:none, a stylesheet with no global ring, a ring covering links but not buttons, a 1px ring, a ring with no offset, a hex ring, a token under the 3.0 bar, outline-none on a link, outline-hidden on a button — plus 3 clean controls, incl. the defect quoted inside a comment and outline-none on a non-control)' },
  { name: 'check:focus', tier: 'red', desc: 'the shipped stylesheet carries one global 2px focus ring on a:focus-visible and button:focus-visible, offset 2px, coloured by a @theme token that clears 3.0 against paper, and nothing in src/ or the artifact suppresses an outline (S043, D328)', needs: ['build'] },
  // One provenance register (S042, D322). The selftest plants on in-memory pages and fixture files, so it
  // can go red before anyone builds (D118); the gate itself reads the emitted pages, so it waits for
  // `build`. Cost @measured 2026-11-14 by this step: 0.05s gate, 0.03s selftest.
  { name: 'check:provenance:selftest', tier: 'yellow', desc: 'the provenance gate can still fail (19 cases @measured 2026-12-02 by `node scripts/check-provenance.mjs --selftest` (19 cases, 0 wrong): 10 plantings - an age past the honest day, a page printing its own build day as an age, the build line read as a feed stamp, both registers on one line, the MS47 wording with the preposition dropped and with the age in it, and a component computing its own age or printing the calendar date itself - plus 9 clean controls, incl. a stale stamp that prints the date, a date form at any age, the footer key, a year in a URL, a future stamp, the rule\u2019s own module being exempt and a comment quoting the defect not counting as a call' },
  // The site's own drawings (S042, D323). Cost @measured 2026-11-14 by this step: 0.04s gate, 0.03s selftest.
  { name: 'check:line-art:selftest', tier: 'yellow', desc: 'the line-art gate can still fail (13 cases: 9 plantings — a hex in a stroke, a hex fill, a currentColor fill, a missing role, a missing label, a 20-word label, a missing caption, an oversized drawing, a figure with no svg at all — and 4 clean controls, incl. fill="none", a bare svg that is not a figure, and a label at exactly the 12-word cap)' },
  // What an alt says, and where the source goes (2026-11-14, the MS04 read, D312). Before this gate the three
  // horizon plates' alts ran 30, 28 and 32 words @measured 2026-11-14 by
  // `git show HEAD:src/components/HorizonBand.astro | grep -o "alt: '[^']*'" | awk '{print NF-2}'` and each opened
  // with a book title, a year and a leaf number -
  // a citation in the place a description belongs - with nothing on the page carrying a caption. Selftest runs
  // on in-memory fixtures, so the rule can go red before anyone builds (D118). Cost @measured 2026-11-14 by
  // this step: 0.16s selftest, 0.14s gate.
  { name: 'check:alt:selftest', tier: 'red', desc: 'the alt gate can still fail (18 cases @measured 2026-12-05 by `node scripts/check-alt.mjs --selftest` (18 cases, 0 wrong): 8 plantings — a bare img, an empty alt nobody declared, a 22-word alt, a citation in an alt with no figcaption, 13 words, an alt that names the file instead of the picture, an img with no intrinsic size, a bare `alt` with no declaration — 5 clean controls, incl. a declared decorative plate and a 12-word alt exactly at the cap, and 5 artifact cases (**S192**, **D587**): the shipped artifact as clean control, the guard that the scanned route list equals `servedRoutes()`, the guard that no served route was skipped, the guard that the denominator contains at least one <img> (a gate counting alts on zero images is green by construction), and the alt deleted from the venue plate on `/dates` — a route `dist/client` contains no file for. With no artifact the five artifact cases cannot run, so the selftest exits 2 rather than printing a clean verdict', needs: ['check:alt'] },
  // Which pages carry the club's own drawings, in the ruled language: hairlines, currentColor, under 1200
  // bytes, captioned (S042, D323). Reads the artifact, so it waits for `build`.
  { name: 'check:line-art', tier: 'yellow', desc: 'every <figure data-line-art> in the artifact is a captioned, role="img" drawing under 1200 bytes whose strokes are currentColor and whose shapes are unfilled (D323)', needs: ['build'] },
  { name: 'check:alt', tier: 'red', desc: 'every img on every SERVED route: an alt, or a declared decorative plate (data-decorative); no alt over 12 words, no alt naming the file’s role, no citation in an alt with no figcaption, no img without intrinsic width/height (D312, D324). Denominator ruled **S192**/**D587**: `servedRoutes()` through `pageFile()`, because every <img> the site paints sits on `/` or `/dates`, both Worker-rendered (ADR-0012), so a walk of `dist/client` opened 4 pages and 0 images — 6 served routes, 4 <img>, 4 described alts, 0 findings @measured 2026-12-05', needs: ['build'] },
  // The homepage's thread list: the cap the component declares, the number the page paints, and a link that
  // actually lands on the page that holds the rest (S042, D320, read §5.4). The cap is read out of
  // WhyJoinUs.astro rather than restated here, so the gate and the page cannot disagree (D238).
  { name: 'check:threads:selftest', tier: 'yellow', desc: 'the thread-list gate can still fail (9 cases: 7 plantings — nine bullets under a cap of six, the rest link deleted, the rest link aimed at Meetup, a dead #threads anchor, a list that quietly dropped two items, no cap declared, an offer with nothing left to offer — plus 2 clean controls) @measured 2026-11-14 by `node scripts/check-threads.mjs --selftest`' },
  { name: 'check:threads', tier: 'yellow', desc: 'the home page paints exactly min(cap, items) thread bullets, and when items exceed the cap the page carries a "the rest of the list" link to /chat#threads and /chat has that id (S042, D320)', needs: ['build'] },
  // A schedule row's shape is a rule, not a preference (2026-11-14, the commissioned read's item 4, D313, S037).
  // The restructure was measured - `design/schedule-geometry.mjs` prints the rail/lane/plate boxes and
  // `design/line-length.mjs` prints characters per line - but both are diagnostics: they exit 0 whatever they
  // measure, so the shape lived only in DESIGN.md prose. Delete the head div, drop `max-w-measure` from the prose
  // wrapper, move the date sentence under the title or put the plate before the copy, and every gate stays green.
  // This gate is the detector, and the cap is checked against DESIGN.md's 40-75 character band using the
  // measured 0.455 em per serif character (32em = ~70 @measured 2026-11-14 by
  // `node design/line-length.mjs /schedule 1240 1024 640 320 --no-build`). Selftest is in-memory (D118).
  // Cost @measured 2026-11-14 by this step: 0.03s selftest, 0.05s gate.
  { name: 'check:row-geometry:selftest', tier: 'yellow', desc: 'the row-geometry gate can still fail (21 cases @measured 2026-12-08 by `npm run check:row-geometry:selftest` (21 cases, 0 wrong): 14 plantings — head deleted, prose uncapped, date sentence after the title, copy zone pulled above the date rail, plate painted back into a row, an image in a row with no plate slot, measure token gone, cap widened to 60em, cap cut to 12em, the <time> wrapper gone, the <time> value disagreeing with data-date, a dated row losing its venue handle, a handle naming a room the row never prints, and (MS81, A11) a SHIPPED row’s heading moved above its whole `data-when` date column, planted in the built bytes — plus 6 clean controls (the fixture row, two venue groups each with its own handle, two rows at one venue both grounded, the widest cap inside the band, an empty calendar, and every row the shipped artifact paints today) and the parser assertion that a shipped row parses as one row; the four zone-word plantings moved to `check:time-zone` under MS76, so a rule has one home (S178). The two shipped-bytes cases need `dist/client`, so the step needs the gate, which needs the build; with no artifact the selftest exits 2 rather than printing green (D265)', needs: ['check:row-geometry'] },
  { name: 'check:row-geometry', tier: 'yellow', desc: 'every date row in the artifact is two zones in order — the date rail and a copy zone (capped prose, one primary link) with no plate painted — the row’s DATE leads its heading: the leaf and the hour sentence both precede the `<h2>` (MS81 **A11**), the date sentence sits in `data-head`, wrapped in `<time datetime>` matching the row’s data-date, and the emitted --container-measure is inside DESIGN.md’s 40-75 character band (D313, D327, D397, **S209**/**D604**). The zone word is not this gate’s rule since MS76 — `check:time-zone` holds it (S178) — and it prints the byte order it compared for every row it audits', needs: ['build'] },
  // MS48 (S126, D509): the map exit. "One link, not four" is a promise about the artifact, so it is gated
  // against the artifact. Cost @measured 2026-11-28 by `node scripts/gate-run.mjs build check:venue-map
  // check:venue-map:selftest` (Linux native, Node 24.22.1, no browser, load 3.5 -> 3.8/16cpu): gate 0.13s,
  // selftest 0.16s — a tenth of the build whose artifact it reads. In the full 106-step deploy set the same two
  // steps read 0.12s and 0.17s @measured 2026-11-28.
  // It reads dist/, so it declares the same dependency as the gate (D118): the ordering in this list is not
  // the contract, the `needs` field is.
  { name: 'check:venue-map:selftest', tier: 'red', desc: 'the map-exit gate can still fail (11 cases @measured 2026-12-05 by `node scripts/check-venue-map.mjs --selftest` (11 cases + the provider mutation, 0 wrong): a row with coordinates and no anchor, the anchor painted twice, a provider href that is not the ruled maps.google.com host (planted twice, both forms), the retired `geo:` anchor painted back on a row (MS76 F9, S180, D576), a data-venue-geo handle disagreeing with the href, coordinates the feed does not carry (planted twice), a q= half that disagrees with the point, a label naming no destination — plus the shipped artifact as the clean control and the provider-list mutation that proves the refusal is the list (D471)', needs: ['build'] },
  { name: 'check:venue-map', tier: 'red', desc: 'after build every printed date row carries exactly one map exit, on the ruled maps.google.com host (MS48, S126, D509; the scheme moved from `geo:` to a named host in MS76, F9, S180, D576), with the coordinates data/events.json carries for that date and no second provider painted anywhere in the row - 1 page, 2 rows, 2 anchors, 0 findings @measured 2026-12-06 by `node scripts/check-venue-map.mjs`', needs: ['build'] },
  // MS49 (S128, D511) — the operator's walk of 2026-11-28 asked for two things the set could not see:
  // two buttons side by side promising the same page, and a date whose source no page explained. Each rule
  // now has a detector, and each detector ships with the planting that proves it can still fail (D282).
  // Cost @measured 2026-11-29 by `node scripts/check-cta-duplicates.mjs` / `--selftest` (Linux native, Node
  // 24.22.1, no browser): gate 0.04s, selftest 0.08s; `node scripts/check-freshness.mjs`: gate 0.04s,
  // selftest 0.13s — together about a third of a second, on the build whose artifact they read.
  { name: 'check:cta-duplicates:selftest', tier: 'yellow', desc: 'the duplicate-ask gate can still fail (10 cases: 6 plantings - the operator\u2019s deleted "All dates" button put back beside "2 more dates", the same pair with one promoted to primary, a second control to /events.ics in the exit band, a www/no-www Meetup pair that only fires once destinations are normalised, the MS52 nesting of a control inside the stack anchor, and the same pair on the 404 page, which is emitted flat as 404.html and is the route the walker must reach - 1 fragment-split planting, 3 clean controls - plus the control-weight mutation that proves the rule reads data-control rather than any matching href (D471) @measured 2026-12-02 by `node scripts/check-cta-duplicates.mjs --selftest` (10 cases + the mutation, 0 wrong)', needs: ['build'] },
  { name: 'check:cta-duplicates', tier: 'yellow', desc: 'no element declaring data-cta-block paints two data-control anchors whose destinations normalise to the same address, and none splits one page across two fragments; repeats across regions are printed as a census, not a failure — 6 pages, 12 declared regions, 0 findings (MS49 ask 2, S128, D511)', needs: ['build'] },
  { name: 'check:freshness:selftest', tier: 'red', desc: 'the provenance-convention gate can still fail (16 cases: 12 plantings - the refused per-card stamp put back, a page with no footer key, the key date written as bare prose with no data-generated-on handle, an impossible date, a date in the future, the deleted legend put back with no marker painted, a marker pointing at an id the page does not have, the key deleted from the 404 page, the /dates stamp dated to the harvest instead of the build (MS76 F5, S178, D574), the handle deleted from a page still printing the stamp, the band\'s date clause painted on a route that paints no body date - once on a nested route and once on the flat-emitted 404 - and the clause deleted from a route that does paint dates (MS81 A13, S212, D607) - plus 4 clean controls: the shipped artifact, the legend WITH a painted marker, and the stamp moved together with its handle, each proving its rule is about the pair and not the words) @measured 2026-12-08 by `node scripts/check-freshness.mjs --selftest` (16 cases + the card-handle mutation + the date-claim mutation + the age arithmetic, 0 wrong)', needs: ['build'] },
  { name: 'check:freshness', tier: 'red', desc: 'every emitted page carries the footer freshness key with a real, non-future data-generated-on date; every "Last checked <date>" line equals the data-generated-on on the same page (MS76 F5, S178, D574); a data-freshness-marker, if painted, names itself and points at that key; no data-event-card stamps itself (MS49 ask 3, S128, D511); and the band\'s date clause is painted on exactly the routes that paint a data-date handle outside their own band, in BOTH directions - a clause with no dates behind it and dates with no clause above them both fail, and the run prints the per-route census (MS81 A13, S212, D607)', needs: ['build'] },
  // MS49 (S128, D511): the operator's first ask was the inconsistency between the root-page card and the
  // /dates cards. The component layer fixed the drawing; this gate is the detector that keeps it fixed,
  // because a shared component can still be handed different facts by two call sites.
  // Cost @measured 2026-11-29 by `node scripts/check-card-parity.mjs` / `--selftest` (Linux native, Node
  // 24.22.1, no browser): gate 0.035s, selftest 0.080s.
  { name: 'check:card-parity:selftest', tier: 'red', desc: 'the parity gate can still fail (11 cases: 7 plantings \u2014 the hero hour changed, the hero venue renamed, the hero address changed, the hero\u2019s Facebook exit removed, a leaf weekday that its own ISO date contradicts, a date written in prose with no <time> or data-date handle, and (MS81 **A2**) the hero title moved back below the date it labels \u2014 4 clean controls: the shipped artifact, an empty-calendar card that prints no date at all, a shipped row duplicated verbatim, and (MS81 **A11**, **S211**) a `/dates` row that leads with its DATE, which is legal on a row and is the half that keeps the two surfaces\u2019 two orders apart \u2014 plus the handle mutation (D471) proving the rule reads data-venue-key/data-venue-name rather than any paragraph that happens to contain the name) @measured 2026-12-08 by `node scripts/check-card-parity.mjs --selftest` (11 cases + the mutation, 0 wrong)', needs: ['build'] },
  { name: 'check:card-parity', tier: 'red', desc: 'every surface that prints a date prints the same hour, venue name, venue address and sign-up set for that date, its leaf weekday matches the date, and its venue handles agree with what it paints — 3 date surfaces (1 hero card, 2 /dates rows), 0 findings @measured 2026-12-06 by `node scripts/check-card-parity.mjs` (MS49 ask 1, S128, D511)', needs: ['build'] },
  // The artifact side of the promise gate: it opens the built pages, so it waits for `build` (D118).
  { name: "check:rsvp-promise", tier: 'red', desc: "the platforms MS12's row promises are exactly the platforms the config declares and the built pages paint, in the plan and in the tracked projection alike", needs: ['build'] },
  // Report-only, not a correctness gate (D253): Tailwind v4 scans every tracked file, so a class name
  // written in design prose lands in the stylesheet every visitor downloads. The number is the budget;
  // the baseline makes a new round's invented class names visible the day they are written.
  { name: 'check:css-utilities', tier: 'yellow', desc: 'utilities in the shipped CSS that no file in src/ writes', needs: ['build'] },
  // MS35 (S068, D440): §2's ranked GAP rows graduate to detectors, and each one here is a detector because
  // its selftest can plant the defect and name the failure (D282's "a check without a selftest is an assertion,
  // not a detector"). All four read the ARTIFACT, so each waits for `build` (D118's table: `dist/` => DEPLOY
  // with needs: ['build']). The rules they enforce are written in DESIGN.md before these gates demand them -
  // each script's header cites the line it enforces - and the corpus that proposes them is input, not authority:
  // the secondary half of rank 2 is refused rather than minted - ruled out on 2026-12-07 (**S196**, **D591**) -
  // because our own shipped tree carries four secondary roles on `/` and three on `/join`. Cost below is what these steps measured
  // in the runner, so the next round's cost guard can compare like-for-like.
  { name: 'check:route-targets:selftest', tier: 'red', desc: 'the route-target gate can still fail (11 cases: 6 plantings — a citation of /schedule, the route the site used until D373 renamed it; a trailing-slash route; an index.html suffix; an anchor moved off its page; an in-page anchor with no id; and the dead path on the 404 page, which must NOT fire — plus 5 clean controls, incl. an emitted file that is not an .html page (/events.ics) and a class string inside compiled island code, which is not markup) @measured 2026-11-18 by `node scripts/check-route-targets.mjs --selftest`' },
  { name: 'check:route-targets', tier: 'red', desc: 'every <a href="/…"> a built page paints names a path the build emits (a page, or an emitted file like /events.ics), no href is a second address for one page (a trailing slash, an index.html or an .html suffix), and every #fragment is an id on the page the anchor LANDS on — 6 pages, 6 distinct internal hrefs, 0 dead (MS35, S068; GAP-ANALYSIS §2 rank 1)', needs: ['build'] },
  { name: 'check:primary-action:selftest', tier: 'yellow', desc: 'the emphasis gate can still fail (17 cases @measured 2026-12-05 by `node scripts/check-primary-action.mjs --selftest` (17 cases, 0 wrong): 7 plantings - the shipped Schedule fixture with its notice\u2019s quiet label promoted to primary, a join page whose computed lead paints twice, the hero\u2019s shout painted a second time as a quiet exit inside the card (MS76 F12), the meeting block gaining a second pointer, the meeting block gaining a second shout, a card splitting its ways in across two exit lines, and one way in walking out of the exit line into the copy zone - plus 9 clean controls (the whole shipped artifact, /, /join, a page with no primary, two secondaries and no primary - the corpus would fail this one, our refusal does not - a role inside compiled island code, one page\u2019s primary as another page\u2019s band link, the meeting block as MS76 ships it, and one destination painted twice in two DIFFERENT blocks) and the declaration mutation, which proves the rule is the `data-cta-block` and not the string (D471)' },
  { name: 'check:primary-action', tier: 'yellow', desc: 'at most one data-control="primary" per built page - /, /join and /404 carry one each, /chat, /dates and /past carry none; the block declaring the next meeting paints at most one primary and one secondary, paints no destination twice (shout plus quiet line), and keeps its ways in on one exit line (MS35, S068; MS76 F12, S186, D581); the secondary count is printed, not bounded - no cap is enforced, ruled (**S196**, **D591**) - 6 pages, 3 primaries, 9 secondaries, 0 findings @measured 2026-12-07', needs: ['build'] },
  { name: 'check:notice-announcement:selftest', tier: 'red', desc: 'the announcement gate can still fail (8 cases: 2 plantings — the shipped /past notice with its role attribute deleted, prose first, and the empty state with its region removed AND a sentence before its title — plus 6 clean controls: a status region, an alert region, a notice that announces itself by its own first <h2>, controls/rows/headers carrying the inset handle in the other order or mid-list, and the handle inside compiled island code) @measured 2026-11-18 by `node scripts/check-notice-announcement.mjs --selftest`' },
  { name: 'check:notice-announcement', tier: 'red', desc: 'every painted notice handle (inset-shadow-rule rounded-control at the FRONT of a block\u2019s class list) carries a live region, an assertive region, or its own title as its first content — 2 painted notices today, both announced; 8 controls and every schedule row carry the inset handle in another order and never fire (MS35, S068; GAP-ANALYSIS §2 rank 3, with the title exemption written out loud)', needs: ['build'] },
  { name: 'check:reduced-motion:selftest', tier: 'red', desc: 'the motion guard can still fail (9 cases: 5 plantings — the shipped sheet with the guard block deleted; a guard written but commented out, which DESIGN.md says does not count; a guard that sets only a colour; a guard scoped to .notice while motion ships on controls; and a guard written into the built sheet and never into src/ — plus 4 clean controls, incl. Tailwind\u2019s own unused @keyframes spin and .animate-spin, which must NOT fire with 0 animate-* written in src/) @measured 2026-11-18 by `node scripts/check-reduced-motion.mjs --selftest`' },
  { name: 'check:reduced-motion', tier: 'red', desc: 'the stylesheet that ships a transition ships a @media (prefers-reduced-motion: reduce) block that neutralises it, in the artifact and not only in src/: 12 transition writes in src/, 1 guard block authored, 1 built, selecting *, neutralising both kinds; a guard inside a comment does not count and Tailwind\u2019s unused @keyframes spin is not mistaken for shipped motion (MS35, S068; GAP-ANALYSIS §2 rank 4 — the one row DESIGN.md already mandated, so its artifact half landed with the gate)', needs: ['build'] },
  // MS36 (S070, D444): the design system's own contract, stated the way the two token-governance rows in
  // design/refs/GAP-ANALYSIS.md §2 rank 10 quote it - a closed set, so anything outside it fails the build. We
  // take their CONTRACT, never their registry file, migration CLI or eslint preset: D440 refuses the machine that
  // would import them, and this gate is what makes that refusal honest rather than aspirational. The fact it
  // catches is one no other gate here can see: check:contrast only ever reads a colour that IS painted, and
  // check:css-utilities (D253) reads the FAR side (a utility in the shipped sheet nothing writes), so a token
  // @theme declares and nothing reads back was invisible to both - and it is already the state of the elevation
  // pair (D105, defined-but-unused until the first menu) and of 14 of the join-path tokens.
  // BOTH rows wait for build, and the reason is written here rather than left to inference: the gate reads
  // dist/client's built sheets AND the class= attributes of its built HTML pages, and the selftest's clean control
  // is that same shipped tree, so neither step is pure - D118's table puts a gate reading dist/ in DEPLOY with
  // needs: ['build'] - and the SELFTEST waits on it too, because its clean control is the shipped tree: run in the
  // same wave as build it raced a half-written dist and died with a TypeError at check-token-usage.mjs:141 instead
  // of a verdict (@measured 2026-11-19 in .design/tmp-gate-logs/deploy/check:token-usage:selftest.txt, which is
  // the reason this row carries needs, not an arrangement). Its 9 plantings are in-memory fixtures, so the step
  // mutates nothing on disk and still shares a wave with the read-only probes. Cost @measured 2026-11-18 by /usr/bin/time
  // called fresh: 0.65s for the gate, 0.22s for the selftest.
  { name: 'check:token-usage:selftest', tier: 'yellow', desc: 'the token-travel gate can still fail (13 cases: 11 plantings - a planted @theme colour no class anywhere names, a hue written only inside a comment, a spacing ladder named only in prose, a macro token named only inside a comment (round 9 §2: the arbitrary-value form is a class write, prose is not), a line-height companion with no base step, a page still writing the class of a token the token file records RETIRED (D316), an allowlist entry for a token @theme no longer declares, an allowlist entry for a tint src/ now paints, the same reservation contradicted by a BUILT PAGE instead, and a planted breakpoint tier never written - plus 2 clean controls (a fixture tree where every token is painted or reserved incl. a macro token written only as `mt-(--space-fixture)`, and the shipped tree at this tip) - 13 cases, 0 wrong @measured 2026-12-09 by `node scripts/check-token-usage.mjs --selftest`)', needs: ['build'] },
  { name: 'check:token-usage', tier: 'yellow', desc: 'every --token @theme declares in src/styles/global.css travels: a class for it is written in src/ outside a comment, or a built page carries it in a class= attribute, or it is reserved in design/token-usage-allowlist.json beside its ruling - and a reserved token whose rule sits in the built sheet because a sentence elsewhere names it is a NOTE whose bytes belong to check:css-utilities, not a finding (D253); the namespace-definition namespaces (--breakpoint-*, --inset-shadow-*, --radius-*, --shadow-*, --leading-*, --font-*, --container-*) are judged by their src/ write counts, since they emit no var() read of themselves; a name inside a comment or a backticked span is a mention, never a paint (61 tokens: 39 written, 8 emitted, 14 reserved, 0 findings @measured 2026-11-18 by `node scripts/check-token-usage.mjs`). Reads dist/, so needs: [build] (MS36, D444; GAP-ANALYSIS §2 rank 10)', needs: ['build'] },
];

// The dev rig (E7, D291): checks that measure the TOOLING a session uses rather than the bytes a visitor
// receives. `check:lsp` proves the pi-lens registration in `.pi-lens.json` still reaches `.astro` - a config
// that rots silently costs a session its code intelligence, but it changes nothing that ships. It is not in
// `verify` for that reason, and CI runs it as its own step so a rig defect is named as a rig defect instead
// of hiding inside the deploy gate set. `npm run verify:rig` is the command; the runner treats it as a gate
// set like any other, with logs and its own cost comparison.
//
// Why the LSP gate checks what it checks: pi-lens can reach `.astro` (19 files - the surface the design
// handles and probe anchors live on) only through a custom server entry in `.pi-lens.json` (D266), and every
// way that entry rots is silent: delete it and the .astro files simply stop answering, drop the tsdk init
// option and astro-ls registers no type service at all (it still answers initialize - measured 2026-11-10),
// switch autoformat or autofix on and a gate set that compares bytes starts seeing files rewritten on every
// edit. Since D270 the gate also spawns the server and requires a handshake, because a config that reads
// perfectly can register a deaf server. It needs no artifact, so it runs before `build` (D118); cost
// @measured 2026-11-13 by this gate: 3.2s gate, 3.8s selftest, inside the rig set.
const RIG = [
  { name: 'check:lsp', tier: 'red', desc: 'the LSP config registers astro-ls for .astro, sets its tsdk, keeps format/autofix off, and the server answers a real handshake' },
  // S202/D597: a gate whose class filter never fires is an assertion, not a detector. This mutates ONE
  // constant of `check:plan` rule 13 at a time and requires the plan gate's own selftest to go red with the
  // failure named AND the miss count that constant alone causes (a red run for another reason is not
  // evidence). Rig code, not shipped bytes, so it rides in the rig set (S028, D291). Cost @measured
  // 2026-12-07 by `npm run check:plan:mutation` (Linux native, Node 24.22.1): 5 `check:plan --selftest` runs
  // (1 control + 4 mutations), 5.92s; the selftest adds one more run. The runner prints its own seconds on
  // every run (D503).
  { name: 'check:plan:mutation', tier: 'red', desc: "rule 13's class filter, its probe requirement, its @measured requirement and its 60-day bar are each load-bearing: 4 mutations of one constant each, every one required to produce a NAMED selftest failure AND the miss count that constant alone causes, with the unmutated gate as clean control (S202, D597)" },
  { name: 'check:plan:mutation:selftest', tier: 'red', desc: "the mutation probe can still fail: it plants its own two blind spots - a rule-13 audit neutered so every mutation 'works', and a mutation anchor that no longer exists so the replace is a no-op - and requires the probe to report both (S202, D597)" },
  { name: 'check:lsp:selftest', tier: 'red', desc: 'the LSP config gate can still fail (9 plantings: 7 config, 2 spawn)' },
  // S206/D601: gate G3 named a file the tree did not have, and `check:plan` reads milestone *statuses*, not
  // gate artifacts - so a gate in the table that never ran looked fine. Rig-side, so it rides here (S028, D291).
  // Cost @measured 2026-12-07 by `node scripts/check-threat-model.mjs` and `... --selftest` (Linux native, Node 24.22.1):
  // 0.12s gate, 0.08s selftest - it reads ~120 tracked files and `stat`s three local ones.
  { name: 'check:threat-model', tier: 'red', desc: 'gate G3\u2019s file exists, every credential-shaped name this tree reads has a dated row in it, and every local file carrying credential values is mode 600' },
  { name: 'check:threat-model:selftest', tier: 'red', desc: 'the threat-model gate can still fail (10 cases: 7 plantings - deleted model, a removed credential row, an uninventoried credential name, a row stripped of its dates, a row past the 60-day bar, an inventory cut to 3 rows, a credential file at 644 - plus 3 clean controls) @measured 2026-12-07' },
  { name: 'cost:selftest', tier: 'red', desc: 'the cost guard can still fail (18 cases @measured 2026-12-07 by `node scripts/cost-guard.mjs --selftest` (18 cases, 0 wrong): 12 planted baseline/load combinations, each with the verdict the guard must produce, and 6 freeze plantings - a run quiet at BOTH ends may be frozen, one over the bar at either end may not, `--force` moves the load bar but never the green rule (D271), and a run with no recorded load is frozen with that stated (D443, D599)' },
  // MS48 (S126, D509), the operator's ruling of 2026-11-28: the browser set stays out of CI, so the part of
  // the card gate that CI can run is its threshold pins - the mutation test the pitfall register demands
  // (D471: a selftest that stays green when a threshold constant is mutated). No Firefox, no artifact, no
  // build: the pins are pure verdict() calls over synthetic reports. Cost @measured 2026-11-28 by
  // `node scripts/check-card-size.mjs --selftest --pins-only` (Linux native, Node 24.22.1): 0.03s, 9 pins.
  // It needs `dist/` for nothing, so it runs before `build` (D118).
  { name: 'check:card-size:pins', tier: 'red', desc: 'the card-size thresholds are pinned from both sides (MIN_CPL 20ch, WIDE_CARD 400px, FOLD_HEADROOM 40px, the R4 overrun ceiling fold.h + round(fold.h/6) = 985px and the R5 primary-control bound fold.h + round(fold.h/6) = 985px, each at BOTH the 320x844 and 390x844 folds, plus the null-answerBottom and null-primary cases) with no Firefox, so CI can run the mutation test the browser gate cannot — MS56 (S134, D518) pins R1, R2 and R1b on BOTH surfaces (the hero wrapper and a `/dates` row), pins a rows-only page as silent on R3/R4 while still firing R2, MS66 (S149, D542) pins R5 from exactly on the bound and one pixel past it, and every pin names WHICH rule must fire rather than merely whether anything fired (D471) — 37 pins, 0 wrong @measured 2026-12-06 by `node scripts/check-card-size.mjs --selftest --pins-only` (Linux native, Node 24.22.1)' },
];

// The browser ritual (D123): everything a human used to type by hand, in one command, over the dist that
// `verify` just built. It does NOT build first — several of these mutate or re-measure the artifact, and
// `check:render:dist` is the `--no-build` form precisely so the run measures the thing being tested.
// The mutating selftest runs after the read-only gates so a crash cannot leave a mutated page under a
// passing render gate.
const BROWSER = [
  // `alone: true` — a step that runs its OWN pool of browsers takes the whole machine. Measured on this rig
  // (Linux, native): check:logo alone is 10s; in a wave beside check:space and check:social:live it took
  // 152s and came back `exit 1 / firefox rc=?` (a timeout, twice in a row), while check:render:dist reports
  // nine internal measurements it already runs JOBS-at-a-time by itself. Two browser pools in one wave buys
  // nothing here — the browser steps are almost all downstream of check:render:dist anyway — and it buys a
  // flake, which is the one thing a gate may not buy.
  // R1's 8 findings @320 (nav 273px-vs-260px on 7 routes + /join's 64px control) were parked on the
  // operator's word under S240 ruling 4a; the word came on 2026-12-20 (1a, D697), the fix landed in
  // shell.css only (nav gap 16->8 below 420px, /join Facebook padding px-8->16px), and this step is green
  // again — so the waiver is retired, not carried. The tier stays yellow: a future @320 regression is
  // named, not ship-blocking, until a ruling moves it.
  { name: 'check:render:dist', tier: 'yellow', desc: 'control geometry, contrast, bands, keylines, nav fit, the logo, the sign-up cluster', alone: true },
  { name: 'check:logo', tier: 'yellow', desc: 'the logo probe at 320 and 1240: painted ink and meaning', needs: ['check:render:dist'], alone: true },
  // A gate nobody can prove can go red is an assertion, not a detector (D118). `check:logo` sat green in the set
  // while its two probe paths were bare names resolving against the cwd (D489), because nothing could plant that
  // defect. The selftest does: it moves a probe, runs the gate, restores it, then runs the GEOMETRY probe against
  // five decoy readings of src/lib/logo.mjs generated from the shipped table (D190: never a typed-out path), and
  // the PIXELS probe against a report whose logo sits outside the shot (record 0015's frame trap). Controls are
  // run alongside every planting. Cost @measured 2026-11-25 by `time npm run check:logo:selftest` three times
  // (Linux native, Node 24.22.1, 16 CPU, load 7.4 -> 7.5/16cpu): 9.86s, 8.99s and 8.59s wall for the whole script,
  // against `check:logo` itself at 10.32s in .design/tmp-gate-logs/browser/manifest.txt - the selftest is the
  // same two firefox probes plus six extra probe invocations, so it costs about one more gate run, which is
  // what a detector has to cost to be worth running.
  { name: 'check:logo:selftest', tier: 'yellow', desc: 'the logo gate can still fail (2 probe-wiring plantings, 5 decoy geometry tables, 1 report with the logo outside the shot, plus controls)', needs: ['check:render:dist', 'check:logo'], alone: true },
  { name: 'check:social:live', tier: 'yellow', desc: 'the card producer itself, into a gitignored temp file', needs: ['check:render:dist'], alone: true },
  { name: 'check:space', tier: 'yellow', desc: 'where the emptiness is, and what each reserved slot measures', needs: ['check:render:dist'], alone: true },
  // The operator's 2026-11-28 walk: the hero meeting card was far too big and no gate could see it. MS44's
  // gate counts paragraphs per region (check:section-scope); the card's cost was PRICED on a round-25 specimen
  // measured 247px on a round-25 SPECIMEN whose rail is a 175x96 plate, while the artifact carried 655px with the
  // date TEXT in the rail (58 chars, 369px needed) — the copy column got 86.8px @measured 2026-11-28 by this step,
  // measured in Firefox on the built page at the four widths the rig owns.
  // MS49 re-derived the fold rules rather than relaxing them (S128, D511): the operator's asks (venue address
  // back in the card, RSVP exits on it) put the block 116.7px inside MS48's whole-box bar, so R3 now measures
  // the ANSWER zone - the leaf, the head, the venue name and the address - and R4 bounds how far the whole
  // block may cross the fold. A rule that measures the box and cannot see which part of it answers the
  // visitor's question is a rule that trades the wrong thing.
  { name: 'check:card-size', tier: 'yellow', desc: 'EVERY [data-event-card] a page paints, at 320/390/640/1240 plus the two fold views on a page that declares an answer block: R1 the copy zone holds >= 20 characters on any wrapped line; R1b every card declares its [data-event-copy] zone; R2 a card >= 400px wide is never taller than it is wide; R3 the ANSWER zone (leaf, head, venue name, venue address) ends at least 40px above the fold at BOTH 320x844 and 390x844; R4 the card+stack block crosses the fold by no more than a sixth of the viewport (141px at 844) (D340, re-derived S128/D511, widened to the rows by MS56/S134/D518, closing D507); R5 the one primary control a page declares, [data-control="primary"], starts no more than a sixth of the fold viewport below the fold line — 8.7px past the line at 320x844 (132.3px of headroom) and 25.1px ABOVE it at 390x844, against the 141px bound (MS66, S149, D542); MS78 (S194, D589) folded the shout into the card and pulled it 128px higher — the same probe read 137px and 67px past @measured 2026-12-02 — 10 measurements, 14 cards, 0 findings @measured 2026-12-06', needs: ['check:render:dist'], alone: true, waiver: { trigger: 'the next dated event renders (latest event 2026-12-19 < render clock; zero-window shape, D703)' } },

  { name: 'check:card-size:selftest', tier: 'yellow', desc: 'the card-size gate can still fail (13 plantings in copies of dist: the hero row layout with a shrink-0 rail put back, an inline 88px copy zone, a card padded taller than it is wide, the answers pushed past the fold (fires R3 AND R4 at both folds), the answers inside the 40px headroom bar (both rules), detail that grows while the answers stay above the fold — R4 and R5 together, the planting that proves the answers and the control are different measurements — the stack deck inflated inside the pointer (R4 again, R3 silent), and the four MS56 plantings on a `/dates` row: an inline 88px copy zone (R1), a card padded taller than it is wide (R2), the copy-zone handle deleted (R1b), the `data-event-card` handle stripped off every row (card-missing); MS66 (S149, D542) adds the two R5 plantings; MS78 (S194, D589) re-derived them, because the page\u2019s one shout now sits INSIDE the card: a 160px block inserted above the `data-ask` row moves the control 160px and the block 160px, so R5 and R4 must fire together and R3 stays silent — what the planting still proves is that R5 measures the CONTROL, not the card. A spacer put INSIDE that row is a zero-width flex item, and `items-center` lifts the shout to the middle of the taller row, moving it only 64px of the 160 @measured 2026-12-06, so the anchor is the ask row opening tag; the 2px version leaves the page clean, so the bound is a line and not "any movement at all". The deck-inflating planting expects R4 alone for the same reason: MS78\u2019s pointer sits beside the shout at 640 and 1240 and under it at the fold widths, so growing the deck grows the block without moving the control\u2019s top. 4 clean controls incl. the shipped artifact and the shipped `/dates` rows; and 37 threshold pins straddling MIN_CPL, WIDE_CARD, FOLD_HEADROOM, OVERRUN_DIVISOR and the R5 control bound, on both surfaces, runnable with no firefox via `node scripts/check-card-size.mjs --selftest --pins-only`) @measured 2026-12-06 by `npm run check:card-size:selftest` (17 cases + 37 pins, 0 wrong). Each planting measures only the route it edited — a selftest that costs seven gate runs is one the ritual skips (D282). The plantings are anchored on handles read out of the built artifact, not typed-out markup: a planting whose anchor no longer exists throws "planting changed nothing" rather than silently testing nothing (D265) - it did on 2026-12-04, when the literal venue address and the `/` cadence sentence in the `short-copy` control had both left the artifact; that control now matches the `data-venue-address` handle and derives its shortened text from what the page paints @measured 2026-12-04 by `node scripts/check-card-size.mjs --selftest` (17 cases + 37 pins, 0 wrong)', needs: ['check:render:dist', 'check:card-size'], alone: true },
  // what the page PAINTS as its ground, and what a hairline measures off those bytes (D143). The rest of the
  // render gate is colour-string arithmetic, so a background-image moves none of its numbers — this is the step
  // that sees pixels, and the only one that can go red on a texture.
  { name: 'check:ground', tier: 'yellow', desc: 'the painted page ground and the painted hairlines, off screenshot bytes', needs: ['check:render:dist'], alone: true },
  // Round 9 §7 G5 (composition brief 2026-12-09): per route the rendered blocks share <= 2 distinct
  // inline-start and inline-end edges at 1240 — the width the §3 hanging-label grid is live at. A
  // browser gate by nature (edges exist only after layout), so it rides this set, not `verify`.
  { name: 'check:axis', tier: 'yellow', desc: 'G5: <= 2 distinct inline-start and inline-end edges per route at 1240, measured on the built page through dist-measure; overflow at the measured width is named too', needs: ['check:render:dist'], alone: true },
  { name: 'check:axis:selftest', tier: 'yellow', desc: 'the axis gate can still fail (9 cases: 5 plantings — the round-9 finding of four right edges, four left edges, a 3px seam the tolerance must not swallow, an overflow, a page that never posted — and 4 clean controls incl. the two-axis grid shape and the tolerance pinned from both sides; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:axis'], alone: true },
  // Round 16 (one-origin brief 2026-12-11): the gate that cannot be gamed. The ink-carrying blocks —
  // the three regions' direct children, the round-9/15 adjudicated semantics — must share ONE start at
  // the measured shell's left edge and end only at the prose cap (shell-left + 563) or the shell's
  // right edge, on /, /dates, /join, /chat and the /specimen canary at 1440/1920/390. The brief's
  // literal "every text box" reading is unsatisfiable (98 structural flags on / alone; the brief's own
  // 3-up specimen fails it), so the gate keeps the axis calibration and adds the anchor. Falsified red
  // on round-15 HEAD {138,258}/{821,1302}; green on the converged tree.
  // The 2 known @1920 ends-findings (/ and /dates measured-ends vs the ratified design/edges.json — C2
  // 5446bb6 moved the content-sized boxes after the record was ratified; edges.json frozen per D690)
  // were parked on the operator's word under S240 ruling 4a; the word came on 2026-12-20 (2a), the
  // amendment landed (two runs agreeing, box SVGs attached, references re-baselined), and this step is
  // green again — so the waiver is retired, not carried.
  { name: 'check:fingerprint', tier: 'yellow', desc: 'round 16: one origin (the shell\u2019s left edge) and only the two legal ends (prose cap, shell right) for every ink-carrying block on all five routes at 1440/1920/390, measured on the built page through dist-measure (the /specimen canary from its own fixture build, D655 — it is not in the shipped artifact); overflow named too', needs: ['check:render:dist'], alone: true, waiver: { trigger: 'the next dated event renders and the routes re-measure on a dated artifact (D703)' } },
  { name: 'check:fingerprint:selftest', tier: 'yellow', desc: 'the fingerprint gate can still fail (15 cases, 0 wrong @measured 2026-12-12 by `npm run check:fingerprint:selftest`: 8 plantings — the round-16 second-origin finding, the round-15 {138,258}/{821,1302} shape red on both rules, a card stopping at 1261, footer links exiting at 1503, a 3px seam, routes disagreeing on the origin, a missing route, an overflow, and the two mobile second-start/second-end cases — plus 7 clean controls incl. the apparatus-only route, the 1px seam, and the five-route control; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:fingerprint'], alone: true },
  // Round 18 (critic letter 2026-12-12): measure containers, name every lane, ratify nothing. The leaf
  // gate above stays the regression detector; THIS is the composition standard: the letter's §1 container
  // predicate, and the operator's design/lanes.json — hand-authored names the gate reads and never writes,
  // because a gate that can invent a name converges on the page it measures. Until the operator's file
  // exists the step measures and publishes, and asserts nothing.
  { name: 'check:lanes', tier: 'yellow', desc: 'round 18: container counts per route and width published every run, and at the ratified width every measured container start must equal a value the operator named for that route in design/lanes.json (±2px) — an unnamed start is `unnamed-lane <x> — name this object or remove it`; a route names at most ten lanes (the letter\u2019s six; /join\u2019s seventh named by operator ruling S227/2a; the full-bleed band\u2019s eighth by S230; the stacked exits\u2019 ninth and tenth names (exits-surfaces, exits-platforms) by the operator\u2019s letter 2026-12-17); the gate reads the operator\u2019s file and never writes it; measure-only (asserts nothing) until the file exists', needs: ['check:render:dist'], alone: true },
  { name: 'check:lanes:selftest', tier: 'yellow', desc: 'the lanes gate can still fail (17 cases, 0 wrong @measured 2026-12-17 by `npm run check:lanes:selftest`: 9 plantings — an unnamed start, the +3px tolerance side, an eleven-lane route (the cap after the operator\u2019s 2026-12-17 letter), a non-array route value, a ghost lane name, a file without `at`, the missing file, the never-posted page, and the overflow — plus 8 clean controls: the ratified shape at 1920, the seven-name /join shape S227 ratified, the ten-name /join shape the operator\u2019s 2026-12-17 letter ratified, the all-routes-three-widths sweep, an unused named lane, the +2px tolerance side, an unratified width, and an unnamed canary route; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:lanes'], alone: true },
  // Round 13 §5 N2 (brief 2026-12-11): "THIS is the gate the operator's complaint encodes." At 1240x900
  // the document is sliced into 600px bands; every band's ink union must cover >= 50% of the page box
  // and no side may hold > 40% empty for 3 consecutive bands. The ink union is the brief's text+image
  // boxes PLUS painted fills that differ from the ground (a tonal band is ink the visitor sees; the
  // relaxation is pinned by a selftest case, and the brief's literal cov figure is printed beside it).
  // Pre-fix shape @measured 2026-12-11: /chat carried 3 painted-under bands of 7, the gate exited 1.
  { name: 'check:fill', tier: 'yellow', desc: 'N2: every 600px band at 1240x900 carries >= 50% ink of the page box and no side leans > 40% empty for 3 consecutive bands, measured on the built page through dist-measure; overflow at the measured width is named too', needs: ['check:render:dist'], alone: true, waiver: { trigger: 'the next dated event renders (D703)' } },
  { name: 'check:fill:selftest', tier: 'yellow', desc: 'the fill gate can still fail (12 cases: 6 red plantings — a band under half ink in the round-13 /chat shape, 49% painted against the 50% bar, a three-band same-side run, an overflow, and the never-posted and no-band reports — plus the bar pinned from both sides (exactly 50% passes), the run count pinned at 3, side alternation pinned clean, the painted-vs-text+image relaxation pinned, and 2 clean controls; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:fill'], alone: true },
  // Round 13 §5 N1 (brief 2026-12-11): the prose measure is a READING rule and nothing else. At 1240,
  // a non-reading element may not carry a computed max-inline-size <= 1.5 x --container-measure, and a
  // non-prose block rendering within 0.9-1.1 x the measure is the cap leaked onto apparatus. Pre-fix
  // shape @measured 2026-12-11: 4-18 findings per route (the brief counted "6+ reds per route"), gate exited 1.
  { name: 'check:measure-scope', tier: 'yellow', desc: 'N1 (D639-refined): no non-reading, non-text-only, non-exempt element carries the reading measure as its computed max-inline-size (inside 0.9-1.1 x the measure) — the cap the brief names — per route at 1240, measured on the built page through dist-measure; the width-band clause is retired (the lane places, the cap leaks) and the ruled surfaces stay exempt by named handle', needs: ['check:render:dist'], alone: true, waiver: { trigger: 'a dated artifact re-measure, or a ruling on the cap leaks (D703)' } },
  { name: 'check:measure-scope:selftest', tier: 'yellow', desc: 'the measure-scope gate can still fail (14 cases: 5 red plantings — the round-13 /chat section capped at the measure, a non-exempt handle, the 0.90x and 1.10x cap-band edges, and the never-posted and no-measure reports — the pass sides pinned alongside (0.89x, 1.11x, an independent 760px composition cap), the reading and text-only exemptions pinned, the ruled-surface handles and surfaces pinned, the duplicate-why de-dupe pinned, and 2 clean controls; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:measure-scope'], alone: true },
  // Round 9 §5/§7 G3 (composition brief 2026-12-09): colour carries priority, not identity — at most one
  // accent-family fill per 800px band, zero --color-path-* text colours, measured on the built page. The
  // band's [data-control="primary"] fill is --color-accent-on-ink (§4's token, check:tonal-mass owns it)
  // and is not counted here; the hover fills are states, not composition.
  { name: 'check:colour-priority', tier: 'yellow', desc: 'G3: at most one --color-accent/--color-accent-strong fill per 800px band and zero --color-path-* text colours per route at 1240, measured on the built page through dist-measure; the tokens are read off the page\u2019s own :root and compared through the canvas at a 3-per-channel tolerance', needs: ['check:render:dist'], alone: true },
  { name: 'check:colour-priority:selftest', tier: 'yellow', desc: 'the colour-priority gate can still fail (9 cases: 4 plantings — two accent fills in one band, the round-9 finding of hue-coloured link text, three path-hue links reporting three findings, a report that read no path tokens — plus a never-posted report and 4 clean controls incl. one fill per band across three bands and the 799/800 band edge; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:colour-priority'], alone: true },
  // Round 9 §1/§7 G1 and §2/§7 G2 (composition brief 2026-12-09), the two P0 gates: the register count
  // (<= 4 distinct steps in rendered headings+body, H1 >= 1.5x body, H1 a claim not a nav label) and the
  // macro rhythm (section breaks in {96, 128, 160} at >= 3x the within-section gap). Both measure the
  // painted page, so both ride the browser set; both verdicts are pure functions, so their selftests
  // plant without a browser (the check:axis pattern).
  { name: 'check:registers', tier: 'yellow', desc: 'G1: <= 4 distinct --text-* steps in rendered headings+body per route at 1240, H1 >= 1.5x the body step, and the H1 text is not a single nav label word (the wordmark is identity, not a map label); chrome registers (text-label/text-micro) and display-step numerals do not spend a heading+body step (§1 retains them for numerals and card titles)', needs: ['check:render:dist'], alone: true },
  { name: 'check:registers:selftest', tier: 'yellow', desc: 'the registers gate can still fail (10 cases: 5 plantings — a fifth step, an h1 under 1.5x, the round-9 finding of a nav-label h1 (and its case-insensitive twin), a missing h1 — plus a never-posted report and 5 controls incl. exactly 1.5x, a claim containing a nav word, and the multi-route clean control; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:registers'], alone: true },
  { name: 'check:macro-space', tier: 'yellow', desc: 'G2: section breaks between the page\u2019s top-level sections are in {96, 128, 160} and >= 3x the largest within-section sibling gap, per route at 1240, measured on the built page through dist-measure; a route with fewer than two sections reads its masthead block against its one section, and a route with no break says so rather than inventing a denominator', needs: ['check:render:dist'], alone: true },
  { name: 'check:macro-space:selftest', tier: 'yellow', desc: 'the macro-space gate can still fail (10 cases: 4 plantings — the round-9 finding of a 64px ceiling, a 48px break, the ratio rule at 96-over-64, a bad break among clean ones — plus a never-posted report, the tolerance edge pinned from both sides, a single-block route, and multi-route clean controls; the verdict is a pure function, so no browser and no build)', needs: ['check:render:dist', 'check:macro-space'], alone: true },
  { name: 'check:ground:selftest', tier: 'yellow', desc: 'four plantings the ground probe must tell apart (it copies dist, so it reads only)', needs: ['check:render:dist', 'check:ground'], alone: true },
  // Round 18 (goal criterion 12): the reference-image instrument. Four committed pictures
  // (design/reference/{root,dates,join,chat}-1920.png) are the ratified composition; this gate re-renders
  // the four routes at 1920 through design/composition-shot.mjs (the one home of the two-pass shot
  // mechanism, D282) and pixelmatches each whole-document frame against its picture, failing above 0.4%
  // differing pixels (MAX_DIFF_RATIO, the round-18 budget; antialiased pixels excluded, so two renders of
  // one composition are silent and a moved box is a finding). It reads the rendered page and runs its own
  // firefox pool, so it rides the browser set (D118's table) with alone: true, and it stands or falls on
  // dist/ being fresh like every other browser step. It NEVER writes design/reference/ — a reference is
  // replaced only by an operator commit that names what moved, and the gate refuses to run while
  // design/reference/ carries uncommitted pictures (the baseline is the ratified commit, not the working
  // tree). The selftest's unit plantings are pure verdict calls over synthetic frames (the threshold
  // pinned from both sides: 0.39%/0.40% silent, 0.41% red — D471); its e2e pair renders `/` and stands
  // down loudly without firefox or a fresh dist (the render:shots pattern, D630).
  { name: 'check:reference-images', tier: 'yellow', desc: 'the four committed design/reference pictures are the ratified composition: each route re-renders at 1920 through design/composition-shot.mjs and pixelmatches against its picture, failing above 0.4% differing pixels — a frame that moved is a finding naming the route and the share; the gate never writes the references and refuses to run against uncommitted ones', needs: ['check:render:dist'], alone: true, waiver: { trigger: 'an operator re-baseline commit of design/reference/ against a dated render (D703)' } },
  { name: 'check:reference-images:selftest', tier: 'yellow', desc: 'the reference gate can still fail (13 cases @measured 2026-12-13 by `npm run check:reference-images:selftest` (13 cases, 0 wrong): 7 unit plantings — a 1px shift, a 1% block, a missing reference, a missing shot, a size mismatch, an undecodable frame, and the threshold pinned from BOTH sides (0.39% and 0.40% silent, 0.41% red — fail ABOVE the bar) — plus 2 clean controls (identical frames; the shipped reference against itself) and the e2e pair (one load of the current dist against the committed / reference is within budget; a 1% red band injected into a COPY of the shot is named drift — never into design/reference/); the e2e pair stands down loudly without firefox or a fresh dist (D630)', needs: ['check:render:dist', 'check:reference-images'], alone: true, waiver: { trigger: 'an operator re-baseline commit of design/reference/ (its e2e pair reads the same dated baselines, D703)' } },
  // Retired in MS76 (round 6, S189, D584). `check:rsvp-preference` and its selftest measured the standing
  // sign-up cluster in a real browser; S184/D579 made that row render only when it has exits to paint, and the
  // exit band owns every club-wide URL, so no route paints a cluster @measured 2026-12-05 by
  // `grep -c 'data-rsvp-cluster' .design/rendered/*.html` — 0 on every route. A gate with no surface cannot
  // plant a defect, so the browser step went with the surface it measured; its one byte-level assertion, the
  // order the band paints its exits, moved into check:rsvp-page rule 6c. Trigger that re-activates it: the day
  // `splitPaths(...).standing` is non-empty for a printed date.
  // last: it edits dist/client/index.html and restores it in a finally block
  // Runs LAST, and the needs list is why it is not just 'after check:render:dist': the selftest PLANTS
  // defects in dist/client/index.html to prove check:render can go red (D118). In the same wave as the
  // read-only probes, a logo or space probe could measure a planted page and report a finding that never
  // happened — a race that reads as a flaky browser gate. (It must not rebuild either: check:render would
  // build over its own fixtures and selftest nothing.)
  { name: 'check:render:selftest', tier: 'yellow', desc: 'thirty-seven mutations, each of which check:render must FAIL, led by a clean-control run on the UNmutated page (**37 cases, 0 wrong** @measured 2026-12-09 by `node design/render-gate-selftest.mjs`; the last two are round 9 §1/§6: a second display step with no numeral handle, and a keyline drawn as a border; 9 of them are the nav: the mark deleted, grown past its declared box, thinned under its 1px floor, pole dropped, and each rung taken away - the label and the wordmark left on the tier below the step this viewport is in, and the mark left at the narrow box above the 640px wide step (MS70, S157; MS72, S162). Last: it mutates dist', needs: ['check:render:dist', 'check:logo', 'check:social:live', 'check:space', 'check:ground'], waiver: { trigger: 'the next dated event renders, so /dates paints a row with an exit line for the sign-up-cluster mutations to anchor on (D703)' } },
];

// The severity table is the runner's own (one home per rule): every step in every set carries an explicit
// tier per the operator's S240 approval of 2026-12-19 — 112 red / 112 yellow / 0 blue, the frozen tagging
// table the implementation executes. `tierOf` resolves a step's tier for the verdict and for the needs
// rule (a yellow or blue failure still runs the steps that need it; only a red failure skips them —
// ruling 3a). An out-of-vocabulary tier throws by name rather than silently re-tiering a gate.
const ALL_STEPS = [...DEPLOY, ...RIG, ...BROWSER];
const stepByName = new Map(ALL_STEPS.map((s) => [s.name, s]));
const tierOf = (name) => resolveTier(stepByName.get(name) ?? { name });
// The written waivers a persistent yellow carries (ruling 4a). Built from the whole table, not the picked
// subset, so a waiver survives a named-subset run.
const WAIVERS = Object.fromEntries(ALL_STEPS.filter((s) => s.waiver).map((s) => [s.name, s.waiver]));

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const positional = args.filter((a) => !a.startsWith('--'));
const serial = flag('--serial') || process.env.GATE_JOBS === '1';
const JOBS = serial ? 1 : Math.max(1, Number(process.env.GATE_JOBS ?? 4));

function pickSet(flagFn) { if (flagFn('--browser')) return BROWSER; if (flagFn('--rig')) return RIG; return DEPLOY; }
function pickSetKey(s) { if (s === BROWSER) return 'browser'; if (s === RIG) return 'rig'; return 'deploy'; }
const set = pickSet(flag);
const setKey = pickSetKey(set);
if (positional.length) {
  const unknown = positional.filter((p) => !set.some((s) => s.name === p));
  if (unknown.length) {
    console.error(`gate-run: unknown step(s): ${unknown.join(', ')}`);
    console.error(`  known: ${set.map((s) => s.name).join(', ')}`);
    process.exit(1);
  }
}
const picked = positional.length ? set.filter((s) => positional.includes(s.name)) : set;

if (flag('--list')) {
  for (const s of picked) console.log(`${s.name.padEnd(26)} ${s.needs ? `after ${s.needs.join(',')} ` : ''}${s.desc}`);
  process.exit(0);
}

if (flag('--audit')) {
  // Every step in every set carries an explicit tier: the severity table is the runner's own (one home per
  // rule), and the re-tally counts tags, not defaults. A step with no tier is a finding here, not a silent
  // red — the default keeps the mechanism additive, but a table that leans on it is unauditable.
  let untagged = 0;
  const grand = { red: 0, yellow: 0, blue: 0 };
  for (const [key, arr] of [['deploy', DEPLOY], ['browser', BROWSER], ['rig', RIG]]) {
    const t = { red: 0, yellow: 0, blue: 0 };
    for (const s of arr) {
      let tier;
      try { tier = resolveTier(s); } catch (e) { console.error(`gate-run --audit: ${e.message}`); untagged++; continue; }
      if (s.tier === undefined) { console.error(`gate-run --audit: ${key}/${s.name} carries no tier (silent default)`); untagged++; continue; }
      t[tier]++; grand[tier]++;
    }
    console.log(`${key.padEnd(8)} ${String(arr.length).padStart(3)} steps — ${t.red} red, ${t.yellow} yellow, ${t.blue} blue`);
  }
  console.log(`total    ${String(DEPLOY.length + BROWSER.length + RIG.length).padStart(3)} steps — ${grand.red} red, ${grand.yellow} yellow, ${grand.blue} blue`);
  console.log(untagged ? `gate-run --audit: ${untagged} untagged step(s) — the table is not clean` : 'gate-run --audit: every step carries an explicit tier');
  process.exit(untagged ? 1 : 0);
}

// The landing page is the artifact's proof that a build exists. ADR-0012 (D512) made `/` server-rendered,
// so there is no `dist/client/index.html` to stat - the resolver is the only thing that knows where the
// page actually is (emitted file or render snapshot), and a set that stats a file that a prerender flag
// removed refuses to run for a reason that has nothing to do with the artifact.
const homePage = pageFile('/', resolve('dist/client'));
if (set === BROWSER && !existsSync(resolve('dist/client')) && !homePage) {
  console.error('gate-run --browser: no artifact and no render snapshot for / — run npm run verify (or npm run build && npm run render:snapshot) first.');
  process.exit(1);
}
// The browser set does not build, so it stands or falls on `dist/` being the build of this tree. Checked here,
// before the first 7s browser step, because the failure is silent otherwise: after a branch switch the gates
// measure the page the previous branch built and report findings about code that is gone — measured 2026-11-03,
// where a merged tree inherited the pre-merge dist and check:render went red on the very defect the branch
// under review had fixed (design/dist-fresh.mjs, D156).
if (set === BROWSER) {
  const st = distState();
  if (!st.fresh && !st.allowed) {
    console.error(`gate-run --browser: ${staleLine(st)}`);
    process.exit(1);
  }
}

// One directory per set, overwritten by the run, so `check:render:dist.txt` always means "the last render
// measurement I ran". A log write must never be what breaks the gate set, so failures are reported loudly
// and do not throw — a silent log failure is the same defect class as no logs at all.
const LOG_DIR = process.env.GATE_LOG_DIR
  // an override is always a gitignored scratch path (`.design/tmp-*`), so a review build's evidence does not
  // overwrite the shipped run's - `tmp-gate-logs` is "the last run wins" and those two runs are not the same page
  || resolve('.design', 'tmp-gate-logs', setKey);
let logBroken = null;
try {
  mkdirSync(LOG_DIR, { recursive: true });
  for (const f of readdirSync(LOG_DIR)) if (f.endsWith('.txt')) unlinkSync(join(LOG_DIR, f));
} catch (e) { logBroken = e.message; }
const runStarted = new Date().toISOString();
const writeLog = (name, { code, secs, out, note = '' }) => {
  if (logBroken) return;
  const head = `# gate-run: ${name}\n# set=${setKey} started=${runStarted} exit=${code} secs=${secs.toFixed(2)}\n# command: npm run --silent ${name}\n`;
  try { writeFileSync(join(LOG_DIR, `${name}.txt`), `${head}${note}\n${out}\n`); }
  catch (e) { logBroken = e.message; }
};

const run = (step) => new Promise((done) => {
  const t0 = process.hrtime.bigint();
  const child = spawn(NPM, ['run', '--silent', step.name], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (b) => { out += b; });
  child.stderr.on('data', (b) => { out += b; });
  child.on('error', (e) => { out += `\nspawn failed: ${e.message}`; });
  child.on('close', (code) => done({
    step,
    code: code ?? 1,
    secs: Number(process.hrtime.bigint() - t0) / 1e9,
    out: out.trimEnd(),
  }));
});

const results = new Map();
// The verdict-shaped record per step ({name, code, secs}), built as steps complete: the live print AND
// the set verdict read this one shape, so the two cannot disagree - and a step can never be printed
// under one shape and counted under another (the WARN-line defect the first browser run caught: the
// runner's own result object nests the step under .step, and classify reads .name).
const ranResults = [];
const t0 = Date.now();
// A wall-clock number with no load number next to it is not a measurement. Measured 2026-11-05 (Linux, 16 CPU):
// `build` was 17.8-21.8s inside the set and **5.85s standalone in the same minute**, because a foreign process
// (`strata-host`) held 542% CPU and load average sat at 8-9.6. That is a +125% cost FAIL with nothing wrong in
// the repo. The guard cannot tell a regression from a contended box unless both numbers are kept, so the
// manifest carries the load at start and at end, and the cost line prints it.
const loadLine = () => `${loadavg()[0].toFixed(1)}/${cpus().length}cpu`;
const load0 = loadLine();
// Skipped steps are collected, not counted here: the set verdict (scripts/gate-verdict.mjs) is the single
// home of the tallies — ok / warn / info / failed / skipped and the exit code all come from it, so the
// live print and the manifest cannot drift from the summary.
const skippedSteps = [];

// Ready-queue waves, not fixed chunks. The chunked version of this put `check:content` and `check:deploy` in
// the SAME wave as `build`, so they looked for a build result that did not exist yet and skipped: the deploy
// set shipped green while its two content gates never ran. A step joins a wave only once its needs have
// SUCCEEDED, which is also what stops a failed `check` from being papered over by running everything
// downstream of it anyway. (Array order still decides who goes first when more than JOBS are ready.)
const remaining = [...picked];
// A step that needs the artifact also needs its rendered half (ADR-0012): `render:snapshot` runs straight
// after `build`, and every gate waiting on `build` reads pages that may only exist as snapshots. Adding it
// here rather than to 30 rows keeps one rule instead of 30 memories (D282's "one home per rule").
const SNAPSHOT_STEP = 'render:snapshot';
const hasSnapshotStep = picked.some((s) => s.name === SNAPSHOT_STEP);
const needsOf = (step) =>
  hasSnapshotStep && step.name !== SNAPSHOT_STEP && (step.needs ?? []).includes('build') && !(step.needs ?? []).includes(SNAPSHOT_STEP)
    ? [...step.needs, SNAPSHOT_STEP]
    : step.needs ?? [];
while (remaining.length) {
  // A need is satisfied when it succeeded OR it is yellow/blue — those ran and were named, whatever their
  // exit (ruling 3a). Only a red need's failure leaves the steps below it unsatisfied.
  const readySteps = remaining.filter((step) => needsOf(step).every((n) => needSatisfied(results.get(n), tierOf(n))));
  if (readySteps.length === 0) {
    // Everything left is waiting on something that failed or was itself skipped.
    for (const step of remaining) {
      const missing = needsOf(step).filter((n) => !needSatisfied(results.get(n), tierOf(n)));
      skippedSteps.push(step.name);
      const why = missing.map((m) => `${m} (${results.get(m) ? 'FAILED' : 'not run'})`).join(', ');
      writeLog(step.name, { code: 'skipped', secs: 0, out: `SKIPPED — needed: ${why}`, note: '\n# The step never ran: an earlier step it needs did not succeed.' });
      console.log(`SKIP ${step.name.padEnd(24)} needed: ${why}`);
    }
    break;
  }
  // An `alone` step gets a wave to itself, and no non-alone step is held back behind one: if the first
  // ready step is alone, the wave is just it; otherwise the wave is the ready steps that are not alone.
  let wave;
  if (serial) wave = readySteps.slice(0, 1);
  else if (readySteps[0].alone) wave = [readySteps[0]];
  else wave = readySteps.filter((s) => !s.alone).slice(0, JOBS);
  if (wave.length === 0) wave = [readySteps[0]];   // everything ready is alone; take the first
  for (const step of wave) remaining.splice(remaining.indexOf(step), 1);
  const waveResults = await Promise.all(wave.map(run));
  for (const r of waveResults) {
    results.set(r.step.name, r);
    const res = { name: r.step.name, code: r.code, secs: r.secs };
    ranResults.push(res);
    const secs = r.secs.toFixed(2).padStart(6);
    writeLog(r.step.name, r);
    // The state decision is the verdict module's (one home): red fails the run, yellow warns + named,
    // blue informs + named. The finding's own output prints for every non-green state — a yellow nobody
    // reads is the defect class D245 punished, so the WARN line names the step AND prints its findings.
    const { state, line } = classify(res, tierOf(res.name), r.step.waiver);
    if (state === 'ok') {
      console.log(`ok   ${res.name.padEnd(24)} ${secs}s`);
    } else {
      console.log(`${line}  ${secs}s`);
      if (r.out) console.log(r.out.split('\n').map((l) => `     | ${l}`).join('\n'));
    }
  }
}

const wall = ((Date.now() - t0) / 1000).toFixed(1);
const sum = [...results.values()].reduce((a, r) => a + r.secs, 0).toFixed(1);
// The set verdict is the single home of the tallies and the exit code: skipped steps join the set as
// skipped (an artifact that was never measured), and a run exits non-zero only on a red failure or a skip.
// Warn and info are named, not blocking (S240).
const allResults = [
  ...ranResults,
  ...skippedSteps.map((name) => ({ name, code: 0, secs: 0, skipped: true })),
];
const v = runVerdict(allResults, tierOf, WAIVERS);
try {
  const manifest = allResults
    .map((r) => {
      const { state } = classify(r, tierOf(r.name), WAIVERS[r.name]);
      const label = { ok: 'ok', warn: 'warn', info: 'info', fail: 'FAIL', skipped: 'skipped' }[state];
      return `${label.padEnd(7)} ${r.name.padEnd(24)} ${r.secs.toFixed(2).padStart(7)}s  -> ${r.name}.txt`;
    })
    .join('\n');
  writeFileSync(join(LOG_DIR, 'manifest.txt'), `# gate-run ${setKey} set, ${runStarted}\n# ${v.ok} ok, ${v.warn} warn, ${v.info} info, ${v.failed} failed, ${v.skipped} skipped — ${wall}s wall, ${sum}s of work (jobs=${serial ? 1 : JOBS}, load ${load0} -> ${loadLine()})\n${manifest}\n`);
} catch (e) { logBroken ||= e.message; }
console.log(`\ngate-run: ${v.ok} ok, ${v.warn} warn, ${v.info} info, ${v.failed} failed, ${v.skipped} skipped — ${wall}s wall, ${sum}s of work (jobs=${serial ? 1 : JOBS}, set=${setKey})`);
console.log(logBroken
  ? `NOTE step output was NOT saved (${logBroken}) — every number above is unverified until you re-run with a writable .design/`
  : `logs  ${LOG_DIR}/ — every step's full output, pass or fail, from this run (gitignored scratch; the last run wins)`);

// The cost of a gate set doubles without anyone deciding it: `verify:browser` went 44.7s -> 85.6s -> 87.8s
// as the width sets grew (D146) and nobody compared two runs. A gate that takes twice as long is a gate
// people stop running, so every green run compares itself against a tracked baseline. The arithmetic - work
// seconds, normalised for the CPU actually free, with the 2x bar and the WARN at 40% - lives in
// scripts/cost-guard.mjs and is tested by `npm run cost:selftest` (D290, E6).
const COST_BASELINE = resolve('design', 'gate-cost.json');
const LOAD_LIMIT = Number(process.env.GATE_LOAD_LIMIT || 6);   // only used when a baseline has no load fields and the comparison cannot be normalised
// Warns do not stop the cost guard — a yellow's work seconds are real work, and the comparison is about the
// rig, not the verdict. Only a red failure or a skip (an unmeasured artifact) holds the set.
let exitCode = v.exitCode;
if (!v.failed && !v.skipped) {
  try {
    const base = existsSync(COST_BASELINE) ? JSON.parse(readFileSync(COST_BASELINE, 'utf8'))[setKey] : null;
    const res = compareCost(base, {
      steps: Object.fromEntries([...results.entries()].map(([n, r]) => [n, r.secs])),
      wallSecs: Number(wall),
      workSecs: Number(sum),
      loadStart: load0,
      loadEnd: loadLine(),
    }, { costKey: setKey, loadLimit: LOAD_LIMIT });
    for (const line of res.lines) console.log(line);
    if (res.fail) exitCode = 1;
  } catch (e) {
    console.log(`cost: baseline unreadable (${e.message}) - comparison skipped.`);
  }
}

if (exitCode) {
  console.log('Nothing was deployed by this command. Fix the FAILs above; the SKIPs are steps that');
  console.log('would have measured an artifact their failed step never produced.');
  process.exit(1);
}
