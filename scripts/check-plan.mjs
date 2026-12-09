#!/usr/bin/env node
// check-plan.mjs — the plan, its tracked projection and the session entry point cannot disagree.
//
// Why this exists (ruling S015, 2026-11-09): the queue lived in `.notes/NEXT.md`, and a session that read
// only NEXT.md saw a priority while `MILESTONES.md` said something else about the same item. Two files that
// both claim "what is next" drift, and the drift is invisible until a session does work that is already
// done, or re-measures a number a ruling already settled. So: one roadmap (`.notes/PLAN.md`), one tracked
// projection (`MILESTONES.md`, because `.notes/` is gitignored and a fresh clone needs something to read),
// and an entry point with no queue (`NEXT.md`). This gate is what makes that a rule instead of an intention.
//
//   node scripts/check-plan.mjs              the gate (in `verify`)
//   node scripts/check-plan.mjs --selftest   plant each defect class and require a named failure
//   node scripts/check-plan.mjs --show       print the parsed milestone rows
//
// CI runs `verify` from a clone, where `.notes/` does not exist. The gate therefore has two modes, the
// same shape `decision-index.mjs --check` uses (D151): with the plan present it audits the plan *and*
// demands the projection match; without it it audits the tracked projection alone and says so. It never
// goes red for the absence of a host-local file, and it never goes green for a milestone row that proves
// nothing.
//
// What it fails on, and why each earns its place:
//   1. a plan section missing            -> "stages, gates, fences, rules" is a claim, not a document
//   2. a milestone row with no exit gate -> an item with no command or ruling is a topic, not a milestone (D151)
//   3. a row with no owner               -> an item nobody is answerable for does not get done
//   4. a status outside the vocabulary   -> a status nobody can test is a mood, not a state
//   5. a paused/blocked row with no trigger -> a deferral without a trigger is lost, not parked (D148)
//   6. the projection disagreeing        -> the plan the clone reads is not the plan this machine has
//   7. a skipped or duplicate MS id      -> ids are append-only; a renumber silently re-points citations
//   8. more than three open questions    -> a queue of unknowns is how a session stalls
//   9. NEXT.md carrying a queue          -> two sources of "next" is the defect this plan replaces
//  10. an S/MS id cited with no entry    -> an id that resolves to nothing reads like evidence (D151)
//  11. a parked row with no trigger      -> the same class as 5, one row at a time
//  12. a section or title defined twice  -> the plan carries a second copy of itself; row scanners read
//     both tables, so the plan has two answers to "what's next" and a hand edit can match either copy
//  13. a parked row that prints a price with no probe or no date -> MS28/S198: an ask priced in prose is
//     decided on a number nobody can re-take. A row saying "costs 481px" or "frees 54px" is a measurement
//     claim, and every measurement claim in this repo carries the probe that produced it and an
//     @measured date (AGENTS.md); the 60-day bound is the same one `check:figures` applies to tracked
//     prose. This rule ran in prose for six weeks before it ran as code: MS28 found four parked rows
//     whose figures were older than the artifact they describe, and one probe whose handle had been
//     deleted under MS78, which made its numbers unreadable rather than merely old.
//  14. a gate row whose named artifact does not exist -> MS07/S206: the gate table's whole point is "a
//     stage is entered when the file proving it exists", and until this rule the table was never read.
//     G3 named docs/threat-model.md, which was not in the tree at all @measured 2026-12-07, and G5 named
//     docs/fixtures/ while the harness `verify` actually runs is data/fixtures/ + scripts/check-handoff.mjs.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const PLAN = '.notes/PLAN.md';
const PROJ = 'MILESTONES.md';
const NEXT = '.notes/NEXT.md';
const QUESTIONS = '.notes/QUESTIONS.md';
const SESSIONS = '.notes/SESSIONS.md';

const STATUSES = ['active', 'next', 'paused', 'queued', 'blocked', 'closed'];
const SECTIONS = ['Stages', 'Gates', 'Milestones', 'Scope fences', 'Decision rules', 'Pitfall register', 'Session protocol', 'Open questions', 'Parked', 'Rulings'];

// --- parsing -----------------------------------------------------------------------------------------------
const rowCells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());
const isRow = (line) => /^\|\s*\*\*MS\d{2}\*\*\s*\|/.test(line);
const milestoneRows = (text) => text.split('\n').filter(isRow)
  .map((l) => ({ id: /^\|\s*\*\*(MS\d{2})\*\*/.exec(l)[1], cells: rowCells(l), line: l }));

const statusOf = (row) => {
  const m = /\b(active|next|paused|queued|blocked|closed)\b/i.exec(row.cells[row.cells.length - 1] || '');
  return m ? m[1].toLowerCase() : null;
};

const sectionText = (text, heading) => {
  const start = text.indexOf('\n## ' + heading);
  if (start < 0) return '';
  const rest = text.slice(start);
  const next = rest.indexOf('\n## ', 1);
  return next < 0 ? rest : rest.slice(0, next);
};

// An exit gate is a command, a gate id, or a ruling. "Make the header nice" is neither.
const hasExitGate = (row) => /npm run |node |wrangler |git merge-tree|\bG\d\b|\bS\d{3}\b|\bD\d{1,3}\b/.test(row.cells[2] ?? '');

// A pause or a block must say what ends it.
const hasTrigger = (row) => /trigger|unblock|resume|until|closes|when |headroom/i.test(row.cells[row.cells.length - 1] || '');

// Parked rows: the second column is the trigger. A blank trigger is the D148 failure mode in table form.
const parkedRows = (plan) => sectionText(plan, 'Parked').split('\n')
  .filter((l) => /^\|/.test(l) && !/^\|[\s|-]*\|$/.test(l) && !/^\|\s*parked\s*\|/.test(l))   // a separator row is not a parked item (the old regex let `|---|---|` through)
  .map((l) => rowCells(l));

// A planning file is one document. When a bad edit leaves a **second copy** of a section - or of the
// whole file - every row scanner reads both: two Milestones tables mean two "current milestone" rows,
// and a unique-text edit silently matches the copy a reader never sees. Only one of them is the plan.
// The match mirrors sectionText's own, so this audits what the parser actually reads.
const duplicateSections = (text) => {
  const head = '\n' + text;
  const twice = (probe) => head.split(probe).length - 1;
  const word = (n) => n === 2 ? 'twice' : n + ' times';
  const out = [];
  const title = twice('\n# ');
  // a second top-level `# ` heading means the document itself is doubled, not one section
  if (title > 1) out.push(`${PLAN} carries its top-level heading ${word(title)} - the document is pasted twice, so the plan a session reads may be either copy`);
  for (const s of SECTIONS) {
    const n = twice('\n## ' + s);
    if (n > 1) out.push(`"## ${s}" is defined ${word(n)} in ${PLAN} - a file that carries a second copy of a section gives every row scanner two answers, and only one of them is the plan`);
  }
  return out;
};

const definedRulings = (plan) => new Set([...sectionText(plan, 'Rulings').matchAll(/\*\*S(\d{3})\b/g)].map((m) => Number(m[1])));
// The register's own entries, keyed strictly: a ruling line starts "- **S095 (". `definedRulings` above is
// deliberately loose (it also matches an inline `**S092**` citation inside the register), which is fine for
// "does this cited id exist" and fatal for "is this id defined once" - a Set collapses a collision, so two
// rulings wearing one number read as one and every citation of that number silently re-points.
const rulingEntries = (plan) => sectionText(plan, 'Rulings').split('\n')
  .filter((l) => /^- \*\*S(\d{3})\b/.test(l))
  .map((l) => Number(/^- \*\*S(\d{3})\b/.exec(l)[1]));
const duplicateRulings = (plan) => {
  const count = new Map();
  for (const id of rulingEntries(plan)) count.set(id, (count.get(id) ?? 0) + 1);
  return [...count].filter(([, n]) => n > 1).sort((a, b) => a[0] - b[0])
    .map(([id, n]) => `S${String(id).padStart(3, '0')} is defined ${n === 2 ? 'twice' : n + ' times'} in ${PLAN} §Rulings - ids are append-only and never renumbered, so a second entry wearing a taken number is two rulings a reader cannot tell apart, and the Set that checks citations hides the collision`);
};
const openQuestions = (plan) => sectionText(plan, 'Open questions').split('\n').filter((l) => /^\d+\.\s/.test(l));

// --- rule 14: a gate is a file, so the gate table must name a file that is there (MS07, S206) ---------
// "A stage is entered when the file proving its gate exists" is AGENTS.md's own sentence, and the plan
// has never checked it. The Gates table's second column names the artifact; this rule reads exactly that
// column, requires a backticked path in it, and requires the path to be in the tree - tracked, unless it
// is a host-local .notes/ file, which a clone cannot have by design (D151's two-mode rule).
// A glob like `docs/adr/0001-*.md` is a prefix: at least one tracked file must start with it.
const gateRows = (plan) => sectionText(plan, 'Gates').split('\n')
  .filter((l) => /^\|\s*\*\*G\d\b/.test(l))
  .map((l) => rowCells(l));

function gateArtifactProblems(plan, tracked) {
  const out = [];
  const rows = gateRows(plan);
  if (!rows.length) return [`the §Gates table has no parseable "| **G1** | ... |" rows - the gate list cannot be audited, so every stage's entry condition is unproven (rule 14, S206)`];
  for (const cells of rows) {
    const id = (cells[0] || '').replace(/\*+/g, '');
    const cell = cells[1] || '';
    const paths = [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((p) => /\//.test(p) || p.endsWith('.md'));
    if (!paths.length) {
      out.push(`${id}: its "the file that proves it" cell names no path - "${cell.slice(0, 60)}" is a description, and a description is not something a fresh clone can check (rule 14, S206)`);
      continue;
    }
    for (const p of paths) {
      const miss = artifactProblem(p, tracked);
      if (miss) out.push(`${id}: ${miss} (rule 14, S206)`);
    }
  }
  return out;
}

// One named artifact -> the reason it is not proof, or null when it is. A glob (`docs/adr/0001-*.md`) is a
// prefix, a trailing slash a directory, a `.notes/` path host-local (it only has to be on this machine, D151).
// Everything else must be tracked AND on disk: that is the half that catches the real failure mode - a gate
// file written on one machine and never committed.
function artifactProblem(p, tracked) {
  if (p.includes(' ') || p.includes('$')) return null;   // a command, not a file: `npm run check:plan` also proves G1
  if (p.startsWith('.notes/')) return existsSync(root + p.replace(/\*+/, '')) ? null : `${p} is not on this machine - a host-local gate file that does not exist cannot gate anything`;
  // A glob is a PREFIX: the G4 row's star form is proved by any tracked file whose path starts with the text
  // that precedes the star. Stripping the star instead of splitting at it leaves a star-free name with no file
  // behind it, matched nothing, and made a gate that is demonstrably paid look unpaid @measured 2026-12-07.
  const key = p.includes('*') ? p.split('*')[0] : p;
  if (p.includes('*') || p.endsWith('/')) {
    return [...tracked].some((f) => f.startsWith(key)) ? null : `${p} matches no tracked file - the document or harness the gate names was never written`;
  }
  if (!tracked.has(p)) return `${p} is not tracked - a gate file a clone cannot read is a gate only this machine can pass`;
  return existsSync(root + p) ? null : `${p} is tracked but not on disk`;
}

// --- rule 13: a parked ask's price is a measurement, so it carries a measurement's provenance ---
// A row is a "price row" when it states a number with a unit AND a cost verb or a signed delta: the
// row's job is to say what an option costs. Design constants stated as rules ("a border adds 2px",
// DESIGN.md's radius scale) are not prices, and the cost verb is what keeps them out of the class.
const PRICE_UNIT = /\d[\d,.]*\s*(px|gzip|bytes|KB)\b/i;
const COST_CLAIM = /[+-]\s*\d|frees|saves|costs?|headroom|fits by|overflow|needs \d|pric|delta|over by|short/i;
// The instrument that produced the figure: a probe path, a gate step, or a bare probe file name.
const PROBE = /(?:design|scripts|integrations)\/\S+\.(?:mjs|js|ts|astro)|\b[a-zA-Z0-9_-]+\.(?:mjs|js|ts|astro)\b|npm run (?:check|audit|probe):[a-z:]+|check:[a-z:]+/i;
const STAMP = /@measured (\d{4}-\d{2}-\d{2})/g;
const MAX_PRICE_AGE_DAYS = 60;   // the same bound check:figures applies to a measured claim in tracked prose

function parkedPriceProblems(plan, today = new Date()) {
  const out = [];
  for (const cells of parkedRows(plan)) {
    const row = cells.join(' | ');
    if (!PRICE_UNIT.test(row) || !COST_CLAIM.test(row)) continue;
    const head = (cells[0] || '').replace(/\*+/g, '').slice(0, 70);
    if (!PROBE.test(row)) { out.push(`parked row priced without a probe: "${head}" states a px/gzip/bytes figure but names no instrument that measured it (rule 13, S198) - name the probe, e.g. \`node design/x.mjs\``); continue; }
    const stamps = [...row.matchAll(STAMP)].map((m) => m[1]).sort();
    if (!stamps.length) { out.push(`parked row priced without a date: "${head}" states a px/gzip/bytes figure and names a probe, but carries no @measured YYYY-MM-DD stamp (rule 13, S198)`); continue; }
    const newest = stamps[stamps.length - 1];
    const age = Math.floor((today - new Date(newest)) / 86400000);
    if (age > MAX_PRICE_AGE_DAYS) out.push(`parked row's price is stale: "${head}" is stamped @measured ${newest}, ${age} days old - a parked price older than ${MAX_PRICE_AGE_DAYS} days is a number a decision may be made on (rule 13, S198)`);
  }
  return out;
}

// The rules every milestone row must satisfy, whoever is reading it - the plan or the projection.
// The column count is fixed per file (plan: id | milestone | exit gate | who | status; projection:
// id | milestone | exit gate | status) so the exit-gate cell is always index 2 and a row with an
// extra or missing cell is a failure rather than a silent misread of the wrong column.
function rowProblems(rows, source, cols) {
  const out = [];
  if (!rows.length) out.push(`${source} has no milestone rows (expected "| **MS01** | ... |")`);
  for (const r of rows) {
    if (r.cells.length !== cols) out.push(`${r.id}: row in ${source} has ${r.cells.length} columns, the table defines ${cols} (${cols === 5 ? 'milestone, exit gate, who, status' : 'milestone, exit gate, status'})`);
    if (r.cells.length >= 4 && !r.cells[3]) out.push(`${r.id}: no named owner in ${source} - an item nobody is answerable for does not get done`);
    if (!hasExitGate(r)) out.push(`${r.id}: no exit gate - an item with no command or ruling that proves it is a topic, not a milestone (D151)`);
    const st = statusOf(r);
    if (!st) out.push(`${r.id}: status "${r.cells[r.cells.length - 1]}" is outside the vocabulary (${STATUSES.join(', ')})`);
    if ((st === 'paused' || st === 'blocked') && !hasTrigger(r)) out.push(`${r.id}: ${st} with no resume trigger - a deferral without a trigger is lost, not parked (D148)`);
  }
  const ids = rows.map((r) => r.id);
  if (ids.length !== new Set(ids).size) out.push(`a milestone id is defined twice in ${source} - ids are never reused`);
  const nums = ids.map((i) => Number(i.slice(2))).sort((a, b) => a - b);
  for (let i = 1; i <= (nums[nums.length - 1] ?? 0); i++) if (!nums.includes(i)) out.push(`MS${String(i).padStart(2, '0')} is missing from ${source} - ids are never skipped, renumbered or reused`);
  const actives = rows.filter((r) => statusOf(r) === 'active');
  if (actives.length > 1) out.push(`${actives.length} milestones are "active" in ${source} - at most one, or the plan has no current milestone`);
  return out;
}

const B64 = /data:[a-z0-9.+-]+\/?[a-z0-9.+-]*;base64,[A-Za-z0-9+/=]+/gi;
const B64RUN = /"[A-Za-z0-9+/=]{80,}"|'[A-Za-z0-9+/=]{80,}'|[A-Za-z0-9+/]{200,}={0,2}/g;
function trackedCitations() {
  const by = { S: new Map(), MS: new Map() };
  let files = [];
  try { files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean); } catch { return by; }
  for (const f of files) {
    if (f === PROJ) continue; // the projection defines MS ids; counting it as a citation is circular
    let text;
    try { text = readFileSync(root + f, 'utf8'); } catch { continue; }
    if (text.includes('\u0000')) continue; // a tracked binary is not prose (D163)
    text = text.replace(B64, ' ').replace(B64RUN, ' ');
    for (const m of text.matchAll(/\bS(\d{3})\b/g)) { const id = Number(m[1]); if (!by.S.has(id)) by.S.set(id, []); by.S.get(id).push(f); }
    for (const m of text.matchAll(/\bMS(\d{2})\b/g)) { const id = Number(m[1]); if (!by.MS.has(id)) by.MS.set(id, []); by.MS.get(id).push(f); }
  }
  return by;
}

function audit(plan, proj, next, citations) {
  const problems = [];
  const planRows = milestoneRows(plan);
  const projRows = milestoneRows(proj);

  // Clone mode: `.notes/` is gitignored, so CI has only the projection. It is still a roadmap, so it is
  // still held to the rules - and the absence of the host-local file is reported, not failed.
  if (!plan) {
    problems.push(...rowProblems(projRows, PROJ, 4));
    const known = new Set(projRows.map((r) => r.id));
    for (const [id, files] of citations.MS) {
      const id2 = 'MS' + String(id).padStart(2, '0');
      if (!known.has(id2)) problems.push(`${id2} cited by ${files.length} file(s) (${files.slice(0, 3).join(', ')}) but no such milestone in the tracked projection`);
    }
    // S### rulings live in the host-local plan, so a clone cannot check them. They are not silently
    // ignored: `--show` in a clone prints what it can see, and the local run is where the register lives.
    return { problems, clone: true };
  }

  // 1. sections
  for (const s of SECTIONS) if (!new RegExp('^## ' + s, 'm').test(plan)) problems.push(`plan section missing: "## ${s}"`);

  // 2-5, 7, 12. the plan's own rows, and the plan's own shape
  problems.push(...duplicateSections(plan));
  problems.push(...rowProblems(planRows, PLAN, 5));
  problems.push(...duplicateRulings(plan));

  // 6. the tracked projection must match, and must be complete
  problems.push(...rowProblems(projRows, PROJ, 4));
  const planStatus = new Map(planRows.map((r) => [r.id, statusOf(r)]));
  const projStatus = new Map(projRows.map((r) => [r.id, statusOf(r)]));
  for (const [id, st] of planStatus) {
    if (!projStatus.has(id)) problems.push(`${PROJ} does not carry ${id}: the tracked projection is missing a milestone a fresh clone would need`);
    else if (projStatus.get(id) !== st) problems.push(`${id} disagrees: PLAN says "${st}", ${PROJ} says "${projStatus.get(id)}" - one of them is wrong, and the diff is invisible in a table cell`);
  }
  for (const id of projStatus.keys()) if (!planStatus.has(id)) problems.push(`${PROJ} carries ${id}, which the plan does not define - projection drift`);

  // 8. open questions capped at three
  const open = openQuestions(plan);
  if (open.length > 3) problems.push(`${open.length} open questions - the cap is three (S015). Answer one, park one with a trigger, or merge two`);

  // 9. NEXT.md is an entry point, not a queue
  if (!next) problems.push(`${NEXT} missing: a session has no entry point`);
  else {
    if (!/no queue/i.test(next)) problems.push(`${NEXT} does not say it carries no queue - that line is what stops a session adding one back`);
    if (!/PLAN\.md/.test(next)) problems.push(`${NEXT} must point at PLAN.md §Milestones for "what is next"`);
    if (!/\bMS\d{2}\b/.test(next)) problems.push(`${NEXT} names no current milestone`);
    if (isRow(next)) problems.push(`${NEXT} carries a milestone table - a queue in the entry point is the defect the plan replaces`);
    if (!/npm run |node /.test(next)) problems.push(`${NEXT} gives no exact command to run first`);
  }

  // 10. ids cited must exist
  const rulings = definedRulings(plan);
  for (const [id, files] of citations.S) if (!rulings.has(id)) problems.push(`S${id} cited by ${files.length} file(s) (${files.slice(0, 3).join(', ')}) but defined in no ruling register`);
  for (const [id, files] of citations.MS) if (!planStatus.has('MS' + String(id).padStart(2, '0'))) problems.push(`MS${String(id).padStart(2, '0')} cited by ${files.length} file(s) (${files.slice(0, 3).join(', ')}) but no such milestone`);

  // 11. parked rows carry triggers
  for (const cells of parkedRows(plan)) {
    if (cells.length < 2 || !cells[1]) problems.push('a parked row has no un-park trigger: ' + (cells[0] || '').slice(0, 60));
  }

  // 13. every parked price names its probe and its date (MS28, S198)
  problems.push(...parkedPriceProblems(plan));

  // 14. every gate names an artifact that is actually in the tree (MS07, S206)
  problems.push(...gateArtifactProblems(plan, new Set(execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean))));

  // the archive files exist and are not stubs
  for (const f of [QUESTIONS, SESSIONS]) {
    if (!existsSync(root + f)) problems.push(`${f} missing`);
    else if (readFileSync(root + f, 'utf8').trim().length < 200) problems.push(`${f} is a stub, not a record`);
  }

  return { problems, clone: false };
}

// --- selftest -----------------------------------------------------------------------------------------------
// Each planting must FAIL. A gate that cannot go red is decoration (the rule every other selftest here
// follows, D118). Rows are mutated by id, not by literal prose, so the test survives the plan being edited.
function rewriteRow(text, id, which, value) {
  return text.split('\n').map((l) => {
    if (!isRow(l) || !l.includes(id)) return l;
    const cells = rowCells(l);
    cells[which] = value;
    return '| ' + cells.join(' | ') + ' |';
  }).join('\n');
}

function selftest(base) {
  const [plan, proj, next, cites] = base;
  const inClone = !plan;                       // CI's checkout has no .notes/ (D151's two-mode rule)
  // Which file carries the milestone rows in this mode, and which cell holds the status. Planting into a
  // file that does not exist proves nothing, so a plan-side defect is planted into the projection in a clone.
  const rows = inClone ? proj : plan;
  const src = inClone ? 'proj' : 'plan';
  const statusCell = inClone ? 3 : 4;
  const drop = (text, id) => text.split('\n').filter((l) => !l.includes('**' + id + '**')).join('\n');
  // A parked row that currently passes rule 13 - the row the plantings mutate. Picking a live row rather
  // than a hardcoded string is what keeps the planting alive when the table is reworded (D268).
  const pricedRow = (plan) => parkedRows(plan).map((c) => c.join(' | '))
    .find((r) => PRICE_UNIT.test(r) && COST_CLAIM.test(r) && PROBE.test(r) && /@measured \d{4}-\d{2}-\d{2}/.test(r));
  // [name, mutation, acceptable wording, does this class of defect exist in a clone at all?]
  const plantings = [
    ['plan section deleted', () => ({ plan: plan.replace(/^## Gates[\s\S]*?(?=\n## )/m, '') }), ['plan section missing'], false],
    ['exit gate removed', () => ({ [src]: rewriteRow(rows, 'MS01', 2, 'make the planning nicer') }), ['no exit gate'], true],
    ['status outside the vocabulary', () => ({ [src]: rewriteRow(rows, 'MS01', statusCell, '**ongoing**') }), ['outside the vocabulary'], true],
    ['paused with no trigger', () => ({ [src]: rewriteRow(rows, 'MS03', statusCell, '**paused**') }), ['no resume trigger'], true],
    ['blocked with no trigger', () => ({ [src]: rewriteRow(rows, 'MS05', statusCell, '**blocked**') }), ['no resume trigger'], true],
    ['projection disagrees', () => ({ proj: rewriteRow(proj, 'MS02', 3, '**queued**') }), ['disagrees'], false],
    ['projection missing a milestone', () => ({ proj: drop(proj, 'MS11') }), ['is missing', 'does not carry'], true],
    ['milestone id skipped', () => ({ [src]: drop(rows, 'MS07') }), ['is missing'], true],
    // The "at most one active" rule needs a **pair** active, so the planting activates two rows: with one,
    // a plan that has no active row at all yields exactly one and never fires. The statuses change every
    // round (and MS rows close faster than they open), so a planting that assumes one row is already
    // active goes dead the day none is - D268's dead-exemption rule, and the 2026-11-16 selftest run
    // that reported "19 plantings, 1 undetected" is what made the pair the shape (D365).
    ['two milestones active at once', () => {
      const free = milestoneRows(rows).filter((r) => statusOf(r) !== 'active');
      if (free.length < 2) throw new Error('fewer than two inactive milestone rows - there is no pair to make active');
      const first = rewriteRow(rows, free[0].id, statusCell, '**active**');
      return { [src]: rewriteRow(first, free[1].id, statusCell, '**active**') };
    }, ['milestones are "active"'], true],
    ['fourth open question', () => ({ plan: plan.replace('## Open questions (capped at three)', '## Open questions (capped at three)\n4. **A fourth one.** Something nobody has answered yet.') }), ['open questions'], false],
    ['queue put back in NEXT', () => ({ next: '| **MS11** | an item in the entry point | a command | **queued** |\n\n' + next }), ['milestone table'], false],
    // The parked table is edited by hand, so the planting finds a live row rather than trusting a literal:
    // a test pinned to one row's exact markup goes dead the day someone rewords it (D268's dead-exemption rule).
    ['park row with no trigger', () => {
      const live = parkedRows(plan).find((c) => c.length >= 2 && c[1]);
      if (!live) throw new Error('the Parked table has no row with a trigger - nothing to plant into');
      return { plan: plan.replace('| ' + live.join(' | ') + ' |', '| ' + live[0] + ' | |') };
    }, ['un-park trigger'], false],
    // Rule 13's plantings take a row that ALREADY satisfies the rule and strips one half of its
    // provenance, so each planting proves the detector reads the row rather than a literal (D268).
    ['parked price with no probe named', () => {
      const live = pricedRow(plan);
      if (!live) throw new Error('no parked row carries a price, a probe and a stamp - nothing to plant into');
      return { plan: plan.replace(live, live.replace(PROBE, 'the probe')) };
    }, ['priced without a probe'], false],
    ['parked price with no @measured date', () => {
      const live = pricedRow(plan);
      if (!live) throw new Error('no parked row carries a price, a probe and a stamp - nothing to plant into');
      return { plan: plan.replace(live, live.replace(/@measured \d{4}-\d{2}-\d{2}/g, '')) };
    }, ['priced without a date'], false],
    ['parked price stamped 90 days ago', () => {
      const live = pricedRow(plan);
      if (!live) throw new Error('no parked row carries a price, a probe and a stamp - nothing to plant into');
      const old = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
      return { plan: plan.replace(live, live.replace(/@measured \d{4}-\d{2}-\d{2}/g, '@measured ' + old)) };
    }, ['price is stale'], false],
    ['milestone row with no owner', () => ({ plan: rewriteRow(plan, 'MS11', 3, '') }), ['no named owner'], false],
    ['milestone row truncated to two columns', () => ({ plan: plan.split('\n').map((l) => /^\| \*\*MS11\*\* \|/.test(l) ? '| ' + rowCells(l).slice(0, 2).join(' | ') + ' |' : l).join('\n') }), ['columns'], false],
    // Extra column is inserted in the middle of a live projection row: the status cell stays parseable,
    // so the only complaint is the column count - and no literal status word is pinned (D268).
    ['projection row with an extra column', () => {
      const live = milestoneRows(proj).find((r) => r.cells.length === 4);
      if (!live) throw new Error('the projection has no 4-column row - nothing to insert a column into');
      const cells = [...live.cells];
      cells.splice(3, 0, 'delegate');
      return { proj: proj.split('\n').map((l) => (isRow(l) && l.includes(live.id) ? '| ' + cells.join(' | ') + ' |' : l)).join('\n') };
    }, ['columns'], true],
    ['ruling id defined twice', () => {
      // The register is edited by hand, so the planting copies a live entry line rather than inventing one:
      // a made-up id pasted into the section would also have to satisfy the citation check, and the class
      // under test is the collision, not the number (D268's dead-exemption rule).
      const lines = plan.split('\n');
      const at = lines.findIndex((l) => /^- \*\*S(\d{3})\b/.test(l));
      if (at < 0) throw new Error('the Rulings register has no entry line - nothing to plant into');
      lines.splice(at + 1, 0, lines[at]);
      return { plan: lines.join('\n') };
    }, ['is defined twice'], false],
    ['ruling id with no entry', () => { const c = { S: new Map(cites.S), MS: new Map(cites.MS) }; c.S.set(777, ['AGENTS.md']); return { cites: c }; }, ['no ruling register'], false],
    ['milestone id cited with no row', () => { const c = { S: new Map(cites.S), MS: new Map(cites.MS) }; c.MS.set(99, ['AGENTS.md']); return { cites: c }; }, ['no such milestone'], true],
    // CI mode: the clone has no plan, so the projection alone is audited - and it must still catch a bad row.
    ['clone: projection row with no exit gate', () => ({ proj: rewriteRow(proj, 'MS02', 2, 'make production match the repo') }), ['no exit gate'], true],
    ['clone: plan and projection both gone', () => ({ plan: '', proj: '' }), ['no milestone rows'], true],
    // Rule 14 (MS07, S206): a gate row names the file that proves it, and until this round the plan never
    // read that column. Each planting edits a LIVE row rather than a literal, so the test survives the table
    // being reworded (D268's dead-exemption rule).
    // The row is rebuilt cell by cell WITH its id cell: a reconstruction that drops cells[0] makes the row
    // stop matching the `| **G1** |` parser, rule 14 then reads five gate rows instead of six, and the
    // planting plants nothing while still reporting a clean run - the defect this gate exists to catch,
    // hidden inside its own test @measured 2026-12-07.
    ['gate artifact renamed to a file nobody wrote', () => {
      const live = gateRows(plan).find((c) => /`docs\/[^`]+\.(md|astro|mjs)`/.test(c[1] || ''));
      if (!live) throw new Error('no gate row names a docs/ artifact - nothing to plant into');
      const cell = (live[1] || '').replace(/`docs\/[^`]+\.(md|astro|mjs)`/, '`docs/gate-artifact-nobody-wrote.md`');
      return { plan: plan.replace('| ' + live.join(' | ') + ' |', '| ' + [live[0], cell, ...live.slice(2)].join(' | ') + ' |') };
    }, ['is not tracked', 'matches no tracked file'], false],
    ['gate artifact renamed to a glob that matches nothing', () => {
      const live = gateRows(plan).find((c) => /`[^`]*\*[^`]*`/.test(c[1] || ''));
      if (!live) throw new Error('no gate row names a glob artifact - nothing to plant into');
      const cell = (live[1] || '').replace(/`[^`]*\*[^`]*`/, '`docs/adr/0099-*.md`');
      return { plan: plan.replace('| ' + live.join(' | ') + ' |', '| ' + [live[0], cell, ...live.slice(2)].join(' | ') + ' |') };
    }, ['matches no tracked file'], false],
    ['gate artifact described instead of named', () => {
      const live = gateRows(plan).find((c) => /`[^`]+`/.test(c[1] || ''));
      if (!live) throw new Error('no gate row names an artifact - nothing to plant into');
      const cell = (live[1] || '').replace(/`[^`]+`/, 'a written review somewhere on the rig');
      return { plan: plan.replace('| ' + live.join(' | ') + ' |', '| ' + [live[0], cell, ...live.slice(2)].join(' | ') + ' |') };
    }, ['names no path'], false],
    // A section pasted a second time: the plan now has two of it, so a hand edit can match either copy
    // and a row scanner reads both. The Gates section is chosen because it carries no milestone rows -
    // duplicating Milestones would be caught by the duplicate-id rule instead, and the planting would
    // then prove nothing about this class (D438).
    ['plan carrying a second copy of a section', () => {
      const m = /^## Gates[\s\S]*?(?=\n## )/m.exec(plan);
      if (!m) throw new Error('no Gates section to duplicate - nothing to plant into');
      return { plan: plan + '\n' + m[0].trim() + '\n' };
    }, ['defined twice', 'document is pasted twice'], false],
  ];
  // NEGATIVE CONTROLS (G6 review, 2026-12-07, ruling S202). A detector that flags everything is a detector
  // the next session silences, so rule 13's discriminator has to be a tested property, not an assumption.
  // Rule 13 reads a row as a price only when it states a unit AND a cost verb: a design constant stated as a
  // rule ("the border adds 2px") is not a price, and the verb is the only thing keeping it out of the class.
  // The control plants exactly that - a px figure with no probe and no stamp - and the detector must ignore
  // it. `node design/plan-gate-mutation.mjs` runs the same planting through a detector with COST_CLAIM
  // removed and requires it to be FLAGGED, which is what makes this control prove the filter rather than a
  // case that happens to pass.
  // Each control carries the rule it is a control FOR, so a silent detector for one rule cannot be
  // counted as a held control while the other rule is the one firing.
  const controls = [
    ['a design constant with a px value, no probe and no date: rule 13 must stay silent', () => {
      const live = parkedRows(plan).map((c) => ({ cells: c, row: c.join(' | ') }))
        .find((r) => r.cells.length >= 2 && r.cells[1] && r.cells[0].length > 10
          && !PRICE_UNIT.test(r.row) && !COST_CLAIM.test(r.row)
          && !PROBE.test(r.row) && !/@measured \d{4}-\d{2}-\d{2}/.test(r.row));
      if (!live) throw new Error('no parked row is free of both a unit and a cost verb - nothing to plant a constant into');
      return { plan: plan.replace('| ' + live.row + ' |', '| ' + live.row + ' the card border adds 2px |') };
    }, /rule 13/i],
    // Rule 14 reads the artifact column only. A nonexistent path written in the "what it proves" column is
    // prose, not an artifact: if the rule matched prose, every plan edit that mentions a deleted file would
    // go red for the wrong reason.
    ["a nonexistent path in a gate row's description column: rule 14 must stay silent", () => {
      const live = gateRows(plan).find((c) => (c[2] || '').length > 20 && !c[2].includes('`'));
      if (!live) throw new Error('no gate row has a backtick-free description - nothing to plant into');
      const desc = (live[2] || '') + ' (`docs/gate-artifact-nobody-wrote.md` is not the artifact)';
      return { plan: plan.replace('| ' + live.join(' | ') + ' |', '| ' + [live[0], live[1], desc, ...live.slice(3)].join(' | ') + ' |') };
    }, /rule 14/i],
  ];
  const control = audit(plan, proj, next, cites);
  if (control.problems.length) {
    console.log('check:plan:selftest FAIL - control: the real plan is already red, so a planted failure proves nothing:');
    for (const p of control.problems) console.log('  ' + p);
    return 1;
  }
  let bad = 0, skipped = 0;
  for (const [name, mutate, wants, cloneApplies] of plantings) {
    if (inClone && !cloneApplies) { skipped++; continue; }   // the file the defect lives in is not in a clone
    const p = { plan, proj, next, cites };
    let delta;
    try { delta = mutate(); } catch (e) { bad++; console.log(`  selftest FAIL - ${name}: nothing to plant into (${e.message})`); continue; }
    // A planting that changes nothing cannot be detected, and a green run would then be a lie: the
    // status-pinned plantings rotted exactly this way when MS04 opened and MS02 was blocked (D268).
    if (Object.entries(delta).every(([k, v]) => v === p[k])) {
      bad++; console.log(`  selftest FAIL - ${name}: the mutation is a no-op on the current plan/projection, so it plants no defect`);
      continue;
    }
    Object.assign(p, delta);
    const { problems, clone } = audit(p.plan, p.proj, p.next, p.cites);
    const hit = problems.find((x) => wants.some((w) => x.toLowerCase().includes(w.toLowerCase())));
    if (hit) console.log(`  selftest ok   - ${name}${clone ? ' [clone mode]' : ''}: caught "${hit.slice(0, 92)}"`);
    else { bad++; console.log(`  selftest FAIL - ${name}: planted a defect the gate did not see (${problems.length} problems reported)`); }
  }
  // Controls are plan-side classes: both plant into a PLAN.md row (a parked row, a gate row), and a clone
  // carries no PLAN.md - run there they fail "nothing to plant into" and red the build for a reason that
  // has nothing to do with the projection, which is exactly how the 2026-12-09 staging push failed CI's
  // check:plan:selftest. Same treatment as plan-side plantings: skipped in a clone, and the summary says so.
  let held = 0;
  for (const [name, mutate, ruleRe] of inClone ? [] : controls) {
    const p = { plan, proj, next, cites };
    let delta;
    try { delta = mutate(); } catch (e) { bad++; console.log(`  selftest FAIL - ${name}: nothing to plant into (${e.message})`); continue; }
    if (Object.entries(delta).every(([k, v]) => v === p[k])) { bad++; console.log(`  selftest FAIL - ${name}: the mutation is a no-op, so it proves nothing`); continue; }
    Object.assign(p, delta);
    const hit = audit(p.plan, p.proj, p.next, p.cites).problems.find((x) => ruleRe.test(x));
    if (hit) { bad++; console.log(`  selftest FAIL - ${name}: the detector flagged a row outside its column ("${hit.slice(0, 92)}")`); }
    else { held++; console.log(`  selftest ok   - control: ${name}: not flagged - each rule reads the column it is about`); }
  }
  if (!inClone && skipped) { console.log('check:plan:selftest FAIL - ' + skipped + ' plantings were skipped outside a clone: a skipped planting proves nothing'); return 1; }
  if (inClone && plantings.length - skipped < 8) { console.log('check:plan:selftest FAIL - fewer than 8 clone-mode plantings: the projection is audited with no detector'); return 1; }
  console.log(`check:plan:selftest - ${plantings.length - skipped} plantings${inClone ? ' [clone mode: ' + skipped + ' plan-side classes skipped, no ' + PLAN + ' in a clone; every projection-side class planted]' : ''}, ${bad ? bad + ' undetected' : 'all detected'}; ${inClone ? controls.length + ' negative control(s) skipped (plan-side: they plant into ' + PLAN + ', which a clone does not carry)' : held + ' negative control(s) held (a px constant with no cost verb is not a price)'}; control clean (${(inClone ? milestoneRows(proj) : milestoneRows(plan)).length} milestones).`);
  return bad ? 1 : 0;
}
const args = process.argv.slice(2);
if (!existsSync(root + PLAN) && !existsSync(root + PROJ)) {
  console.error('check:plan FAIL - neither .notes/PLAN.md nor MILESTONES.md exists: this repo has no roadmap at all.');
  process.exit(1);
}
const plan = existsSync(root + PLAN) ? readFileSync(root + PLAN, 'utf8') : '';
const proj = existsSync(root + PROJ) ? readFileSync(root + PROJ, 'utf8') : '';
const next = existsSync(root + NEXT) ? readFileSync(root + NEXT, 'utf8') : '';
const cites = trackedCitations();

if (args.includes('--show')) {
  for (const r of milestoneRows(plan || proj)) console.log(`${r.id}  ${(statusOf(r) ?? '?').padEnd(7)} ${r.cells[1].slice(0, 80)}`);
  process.exit(0);
}
if (args.includes('--selftest')) process.exit(selftest([plan, proj, next, cites]));

const { problems, clone } = audit(plan, proj, next, cites);
if (problems.length) {
  console.error('check:plan FAIL - the plan, its tracked projection and the entry point do not agree:');
  for (const p of problems) console.error('  ' + p);
  console.error('  Fix the plan, not the symptom: PLAN.md §Milestones is the source, and MILESTONES.md mirrors it in the same commit.');
  process.exit(1);
}
const rows = milestoneRows(plan || proj);
if (clone) {
  console.log(`check:plan ok (clone mode - ${PLAN} is host-local, so the tracked projection is the roadmap) - ${rows.length} milestones (${rows.map((r) => statusOf(r)).join(', ')}), every row has an exit gate and an owner.`);
} else {
  console.log(`check:plan ok - ${rows.length} milestones (${rows.map((r) => statusOf(r)).join(', ')}), every row has an exit gate and an owner, open questions ${openQuestions(plan).length}/3, ${rulingEntries(plan).length} rulings, ${parkedRows(plan).length} parked items each with a trigger and every priced one stamped within ${MAX_PRICE_AGE_DAYS} days, projection matches, ${NEXT} carries no queue.`);
}
