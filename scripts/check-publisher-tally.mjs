#!/usr/bin/env node
/**
 * check:publisher-tally — the verdict tally quoted in prose is the tally the contract's table actually holds.
 *
 *   npm run check:publisher-tally              # the gate
 *   npm run check:publisher-tally:selftest     # plant each defect, require each to FAIL
 *   node scripts/check-publisher-tally.mjs --show   # the rows the gate counted, as it counted them
 *
 * Why (MS29, S207, D602): §4b of docs/spec/source-contract.md is the tracked home of the operator's
 * free-online-events list, and PLAN.md §Milestones, PLAN.md §Parked, MILESTONES.md and the session
 * reports all restate its verdicts as a tally ("2 AGGREGATE / 1 ASK / 12 REJECT"). On 2026-12-07 the
 * table held 2 AGGREGATE, 2 ASK and 11 REJECT while four files said 1 ASK and 12 REJECT: the Joint
 * Mathematics Meetings row reads "ASK — bot-gated", and the copy remembered it as a rejection @measured
 * 2026-12-07 by this probe. A number that summarises a table is a claim about that table; nothing
 * checked it. `check:figures` ages stamps, `check:plan` compares milestone statuses - neither reads a
 * verdict column.
 *
 * Rules:
 *   FAIL  table-unreadable        — §4b's publisher table is not in the file (a section renamed or
 *                                   deleted makes every downstream tally unverifiable)
 *   FAIL  row-with-no-verdict     — a publisher row whose verdict cell names none of AGGREGATE / ASK /
 *                                   REJECT, so the row is in the table but contributes to no count
 *   FAIL  tally-drift             — a "N AGGREGATE ... N ASK ... N REJECT" string in the tracked
 *                                   projection or the host-local plan whose numbers are not the table's
 *   INFO  host-local-skipped      — `.notes/` is gitignored, so a CI clone has no PLAN.md to check; the
 *                                   gate says so rather than pretending it read it (add-a-gate §4)
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const CONTRACT = 'docs/spec/source-contract.md';
const VERDICTS = ['AGGREGATE', 'ASK', 'REJECT'];

// Files that may QUOTE the tally. Tracked ones are always read; host-local ones only when present.
const PROSE = [
  { path: 'MILESTONES.md', tracked: true },
  { path: 'docs/spec/source-contract.md', tracked: true },
  { path: '.notes/PLAN.md', tracked: false },
  { path: '.notes/SESSIONS.md', tracked: false },
  { path: '.notes/NEXT.md', tracked: false },
  { path: '.notes/roadmap-events.md', tracked: false },
];

/**
 * The verdict table inside §4b - the one whose header names a `verdict` column. §4b carries TWO tables: the
 * older "candidate | fields it would give | ..." one and the verdict one. Counting the first as verdict rows
 * is the parser's own defect - it read 17 rows and flagged two "no-verdict" rows when the table carrying the
 * rulings has 15 @caught 2026-12-07.
 */
function tableRows(contractText) {
  const lines = contractText.split('\n');
  const start = lines.findIndex((l) => /^### 4b\b/.test(l));
  if (start < 0) return null;
  let header = -1;
  for (let i = start; i < lines.length; i++) {
    if (/\|\s*verdict\s*\|/i.test(lines[i])) { header = i; break; }
    if (i > start && /^### 4c\b/.test(lines[i])) break;
  }
  if (header < 0) return null;
  const rows = [];
  for (let i = header + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim().startsWith('|')) break;   // the table ends at the first non-table line
    const cells = line.split('|').map((c) => c.trim());
    cells.pop();
    if (/^-+$/.test(cells[1] || '')) continue;  // the |---|---| separator
    rows.push({ line: i + 1, cells, verdict: cells[cells.length - 1] || '' });
  }
  return rows;
}

function countVerdicts(rows) {
  const tally = { AGGREGATE: 0, ASK: 0, REJECT: 0 };
  for (const r of rows) for (const v of VERDICTS) if (new RegExp(`\\b${v}\\b`).test(r.verdict)) tally[v]++;
  return tally;
}

/** "2 AGGREGATE, 2 ASK, 11 REJECT", "2 AGGREGATE / 1 ASK / 12 REJECT", and the parenthesised form. */
const TALLY_RE = /(\d+)\s*AGGREGATE\b[\s\S]{0,220}?(\d+)\s*ASK\b[\s\S]{0,220}?(\d+)\s*REJECT\b/g;

function verdict(contractText, proseTexts) {
  const findings = [];
  const notes = [];
  const rows = tableRows(contractText);
  if (!rows) {
    findings.push(`table-unreadable: ${CONTRACT} has no \`### 4b ... ### 4c` + ' publisher table - every tally quoted from it is unverifiable');
    return { findings, notes, tally: null, rows: [] };
  }
  const tally = countVerdicts(rows);
  for (const r of rows) {
    if (!VERDICTS.some((v) => new RegExp(`\\b${v}\\b`).test(r.verdict))) {
      findings.push(`row-with-no-verdict: line ${r.line} of ${CONTRACT} is a publisher row whose verdict cell says "${r.verdict.slice(0, 40)}" - name it AGGREGATE, ASK or REJECT so the tally can count it`);
    }
  }
  for (const [path, text] of proseTexts) {
    for (const m of text.matchAll(TALLY_RE)) {
      const [nagg, nask, nrej] = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (nagg === tally.AGGREGATE && nask === tally.ASK && nrej === tally.REJECT) continue;
      findings.push(`tally-drift: ${path} says ${nagg} AGGREGATE / ${nask} ASK / ${nrej} REJECT; ${CONTRACT} §4b's verdict column counts ${tally.AGGREGATE} AGGREGATE / ${tally.ASK} ASK / ${tally.REJECT} REJECT (${rows.length} rows) - write the numbers the table holds, or re-run \`node design/publisher-candidates.mjs\` and re-rule the rows`);
    }
  }
  const missing = PROSE.filter((p) => !p.tracked && !existsSync(root + p.path)).map((p) => p.path);
  if (missing.length) notes.push(`host-local-skipped: ${missing.join(', ')} not present (a CI clone has no .notes/) - the tracked projection is what this run compared`);
  return { findings, notes, tally, rows };
}

function readProse() {
  return PROSE.filter((p) => existsSync(root + p.path)).map((p) => [p.path, readFileSync(root + p.path, 'utf8')]);
}

function runGate() {
  const contract = readFileSync(root + CONTRACT, 'utf8');
  const { findings, notes, tally, rows } = verdict(contract, readProse());
  for (const f of findings) console.log('FAIL ' + f);
  for (const n of notes) console.log('INFO ' + n);
  if (tally) {
    console.log(`tally: ${rows.length} verdict rows -> ${tally.AGGREGATE} AGGREGATE, ${tally.ASK} ASK, ${tally.REJECT} REJECT`);
    for (const r of rows) {
      const v = VERDICTS.find((x) => new RegExp(`\\b${x}\\b`).test(r.verdict));
      console.log(`  ${String(v).padEnd(9)} ${r.cells[1].slice(0, 72)}`);
    }
  }
  if (findings.length) { console.log(`check:publisher-tally: ${findings.length} finding(s)`); process.exit(1); }
  console.log('check:publisher-tally: ok - every quoted tally matches the table');
}

function show() {
  const contract = readFileSync(root + CONTRACT, 'utf8');
  const rows = tableRows(contract) || [];
  console.log(`${CONTRACT} §4b: ${rows.length} rows, ${countVerdicts(rows)} `);
  for (const r of rows) console.log(`${r.line}: ${(r.cells[1] || '').slice(0, 80)}`);
}

function selftest() {
  const contract = readFileSync(root + CONTRACT, 'utf8');
  const realRows = tableRows(contract);
  if (!realRows) { console.log('check:publisher-tally:selftest: the contract table is missing - cannot plant'); process.exit(1); }
  const real = countVerdicts(realRows);
  const correct = `${real.AGGREGATE} AGGREGATE / ${real.ASK} ASK / ${real.REJECT} REJECT`;

  // A prose string that states the tally correctly, so plantings are mutations of a real shape rather
  // than of nothing.
  const goodProse = `Verdicts: **${real.AGGREGATE} AGGREGATE** (the calendar row), **${real.ASK} ASK**, **${real.REJECT} REJECT**, each naming its measurement.`;

  const cases = [];
  const add = (name, contractText, prose, expect, must) => cases.push({ name, findings: verdict(contractText, prose).findings, expect, must });
  // A planting whose replace matches nothing changes the file zero times and would print "ok" for a test
  // that planted nothing (the dead-exemption rule, D268): every mutation here is asserted to be a mutation.
  const plant = (name, anchor, replacement) => {
    const mutated = contract.replace(anchor, replacement);
    if (mutated === contract) { console.log(`FAIL  plant: ${name} - anchor ${JSON.stringify(String(anchor))} matched nothing in ${CONTRACT}`); wrongPlants++; return contract; }
    return mutated;
  };
  let wrongPlants = 0;

  add('control: the shipped contract and the shipped prose', contract, [['MILESTONES.md', goodProse]], 0);
  add('control: prose that names AGGREGATE with no tally at all', contract, [['MILESTONES.md', 'The list splits into AGGREGATE candidates and rejects.']], 0);
  add('control: the header row and the |---| separator are not counted as verdicts', contract, [], 0);
  add('plant: the ASK count is under-stated by one', contract, [['MILESTONES.md', `**${real.AGGREGATE} AGGREGATE**, **${real.ASK - 1} ASK**, **${real.REJECT + 1} REJECT**`]], 1, 'tally-drift');
  add('plant: a REJECT row is reclassified ASK and the prose is not updated', plant('reclassify', /\*\*REJECT — not mathematics\*\*/, '**ASK — not mathematics**'), [['MILESTONES.md', goodProse]], 1, 'tally-drift');
  add('plant: a verdict cell stripped so the row counts for nothing', plant('strip-cell', /\*\*REJECT — the domain does not exist\.\*\*/, '**see the note below**'), [['MILESTONES.md', goodProse]], 2, 'row-with-no-verdict');
  add('plant: the verdict table loses its header row, so nothing is countable', plant('orphan-table', /^\| publisher \| upcoming \|.*\n/m, ''), [['MILESTONES.md', goodProse]], 1, 'table-unreadable');
  add('plant: §4b itself is renamed away', plant('rename-section', /^### 4b\. Candidate sources/m, '### 4bA. Candidate sources'), [['MILESTONES.md', goodProse]], 1, 'table-unreadable');
  add('plant: the host-local plan carries the stale tally', contract, [['MILESTONES.md', goodProse], ['.notes/PLAN.md', `**${real.AGGREGATE} AGGREGATE / ${real.ASK - 1} ASK / ${real.REJECT + 1} REJECT** (MS29)`]], 1, 'tally-drift');

  let wrong = 0;
  for (const c of cases) {
    const ok = c.findings.length === c.expect && (!c.must || c.findings.some((f) => f.startsWith(c.must)));
    if (!ok) wrong++;
    console.log(`${ok ? 'ok   ' : 'FAIL '} ${c.name} -> expected ${c.expect} finding(s)${c.must ? ' including ' + c.must : ''}, got ${c.findings.length}${c.findings.length && c.expect ? ': ' + c.findings[0].slice(0, 90) : ''}`);
  }
  if (wrongPlants) wrong += wrongPlants;
  // The correct string is derived from the table, so the planting above is never a no-op: a table whose
  // counts a mutation cannot change would print "ok" for a test that changed nothing (D268).
  console.log(`baseline: ${correct} over ${realRows.length} rows`);
  console.log(`check:publisher-tally:selftest: ${cases.length} cases, ${wrong} wrong`);
  process.exit(wrong ? 1 : 0);
}

const mode = process.argv[2];
if (mode === '--selftest') selftest();
else if (mode === '--show') show();
else runGate();
