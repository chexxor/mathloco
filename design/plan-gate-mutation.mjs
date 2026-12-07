#!/usr/bin/env node
// design/plan-gate-mutation.mjs — does `check:plan` rule 13 actually discriminate, or is it always green?
//
// Why this exists (ruling S202, decision D597, 2026-12-07, from this round's G6 review). Rule 13 prices a
// §Parked row only when the row states a unit **and** a cost verb, then demands the instrument and the
// @measured date. Its selftest plants three provenance defects, all taken from rows that already satisfy the
// rule, so a green run proves the detector reads a live row (D268) — but it proves nothing about the
// **filter** that decides which rows are in the class at all. A detector whose discriminator never fires is
// an unproven rule: the next session that finds a false positive silences it and nobody can tell what was
// lost. The fix is the mutation test the pitfall register already demands (D471): change one constant of
// the detector and require the selftest to go red, **by name**.
//
// Each mutation below is a one-constant change to a copy of the gate. The mutated copy is written to
// `.design/` (gitignored scratch, ruling D286) and run with `--selftest`. A mutation counts only if it
// produces the failure it is supposed to produce AND the number of rule-13 plantings that go undetected is
// exactly what that one constant changing should cause — a red run for some other reason is not evidence.
// The unmutated gate is the clean control (D118: a gate nobody has seen fail is measuring nothing).
//
//   node design/plan-gate-mutation.mjs              run all four, exit 0 only if every one fired as named
//   node design/plan-gate-mutation.mjs --verbose    print each mutated run's own lines
//   node design/plan-gate-mutation.mjs --selftest   plant the two ways THIS probe goes blind, and require
//                                                   it to report them (S202's rule applies to the probe too)
//
// The probe's own silent failure modes are the ones worth planting:
//   1. the gate's rule-13 audit is neutered, so every mutation "works" because the rule reports nothing at
//      all — the per-mutation miss count is what makes the probe notice that;
//   2. a mutation anchor is renamed upstream, so the `replace` matches nothing and the "mutation" is the
//      gate itself, printing "ok" for a test that ran on no change.
//
// It is in `verify:rig` (S028, D291): it tests the rig's own detector, not a byte a visitor receives, so a
// failure here is named as a rig defect rather than hidden inside the deploy set. Cost @measured 2026-12-07
// (Linux native, Node 24.22.1): five `--selftest` runs of `check:plan` (one control, four mutations); the
// probe's own selftest adds one more run and the no-op planting needs no run at all. The runner prints the
// step's own seconds on every run (D503); `design/gate-cost.json` holds the frozen figures.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const GATE = readFileSync(ROOT + 'scripts/check-plan.mjs', 'utf8');
const VERBOSE = process.argv.includes('--verbose');

// A "miss" is a rule-13 planting the gate did not catch; check-plan prints it as
//   selftest FAIL - parked price ...: planted a defect the gate did not see
// and the probe's own negative control prints a miss with "the detector priced a design constant".
const MISS = /^  selftest FAIL - parked price/gm;
const CONTROL_FLAGGED = /no parked row is free of both a unit and a cost verb|the detector priced a design constant as an ask/;

// name | the one constant changed | the line that MUST appear | how many rule-13 plantings must go unseen | why
const MUTATIONS = [
  ['cost-verb filter removed (COST_CLAIM -> /./)',
    (s) => s.replace(/const COST_CLAIM = [^\n]*\n/, 'const COST_CLAIM = /./\n'),
    CONTROL_FLAGGED, 0,
    'the negative control plants "the card border adds 2px" with no probe and no date; with the verb filter gone that row becomes a price row and rule 13 must demand provenance for it. The probe requires THAT line specifically: a neutered rule makes the selftest red too, and a probe satisfied by any red is not discriminating either.'],
  ['60-day price bar widened to 150 (MAX_PRICE_AGE_DAYS -> 150)',
    (s) => s.replace(/const MAX_PRICE_AGE_DAYS = 60/, 'const MAX_PRICE_AGE_DAYS = 150'),
    /parked price stamped 90 days ago: planted a defect the gate did not see/, 1,
    'the selftest plants a 90-day-old stamp on a live row. If widening the bar hides exactly that one planting, the 60-day bound is load-bearing; if a future round quietly raises it, the detector stops catching stale prices while still printing "stamped within 60 days".'],
  ['instrument check made always-true (PROBE -> /./)',
    (s) => s.replace(/const PROBE = [^\n]*\n/, 'const PROBE = /./\n'),
    /parked price with no probe named: planted a defect the gate did not see/, 1,
    'rule 13\'s other half is "name the instrument that printed the number". A detector that accepts any text as an instrument names one it never checked.'],
  ['unit half of the class filter made impossible (PRICE_UNIT -> never matches)',
    (s) => s.replace(/const PRICE_UNIT = [^\n]*\n/, 'const PRICE_UNIT = /z^/;\n'),
    /nothing to plant into/, 3,
    'the unit is what makes a row a price row at all. A detector that never classifies a row cannot even find a live row to plant into, and the selftest says so out loud instead of printing "every priced one stamped within 60 days" while checking nothing.']
];

function runSelftest(source, label) {
  const file = ROOT + '.design/tmp-plan-gate-' + label + '.mjs';
  writeFileSync(file, source);
  const r = spawnSync('node', [file, '--selftest'], { encoding: 'utf8', timeout: 120000 });
  const out = (r.stdout || '') + (r.stderr || '');
  return { out, code: r.status, misses: (out.match(MISS) || []).length };
}

// Evaluate one (possibly sabotaged) gate against one list of mutations.
function evaluate(gateSource, mutations, header = '') {
  let bad = 0;
  if (header) {
    const control = runSelftest(gateSource, 'control');
    const controlLine = (control.out.match(/check:plan:selftest - .*$/m) || [''])[0];
    if (control.code !== 0 || control.misses) {
      console.log(`${header} FAIL - the clean control is red (${control.misses} rule-13 plantings unseen), so a mutated failure proves nothing:`);
      console.log('  ' + controlLine);
      return { bad: -1, detail: 'control red' };
    }
    console.log(`control (gate as shipped): exit ${control.code}, 0 rule-13 plantings unseen - ${controlLine}`);
  }
  for (const [name, mutate, expect, expectedMisses, why] of mutations) {
    const src = mutate(gateSource);
    if (src === gateSource) {
      bad++;
      console.log(`plan-gate-mutation FAIL - ${name}: the mutation did not change the gate, so it tests nothing - a renamed anchor turns a mutation into a no-op that still prints "ok" (${why})`);
      continue;
    }
    const label = name.split(' ')[0].replace(/[^a-z0-9-]/g, '');
    const r = runSelftest(src, label);
    const hit = r.out.split('\n').find((l) => expect.test(l));
    if (!hit || r.misses !== expectedMisses) {
      bad++;
      const how = !hit ? 'produced no named failure at all' : `left ${r.misses} rule-13 plantings unseen instead of the ${expectedMisses} this constant alone causes`;
      console.log(`plan-gate-mutation FAIL - ${name}: mutating that constant ${how} (exit ${r.code}); the detector does not actually read it - ${why}`);
    } else {
      console.log(`ok - ${name}: the selftest caught it (exit ${r.code}, ${r.misses} planting(s) unseen as expected) - ${hit.trim().slice(0, 92)}`);
    }
    if (VERBOSE) console.log(r.out);
  }
  return { bad, detail: `${bad} of ${mutations.length} mutations went unnoticed` };
}

// --- the probe's own selftest: plant the two ways this instrument goes blind ---
const NOOP_MUTATION = ['no-op mutation planted (an anchor that does not exist)',
  (s) => s.replace(/const MAX_PRICE_AGE_DAYS_NEVER_EXISTS = 60/, 'const MAX_PRICE_AGE_DAYS_NEVER_EXISTS = 150'),
  /never matched/, 0,
  'renaming a constant upstream is the silent rot: the replace matches nothing, the "mutation" is the gate itself, and the probe prints ok for a test that ran on no change at all'];

// name | sabotage of the gate (null = the gate as is) | mutations to run | why the probe must fail here
const PLANTINGS = [
  ['rule 13 neutered (its audit skipped) - the age mutation must be reported as unnoticed',
    (s) => s.replace('if (!PRICE_UNIT.test(row) || !COST_CLAIM.test(row)) continue;', 'if (true) continue;'),
    [MUTATIONS[1]],
    'a gate whose rule reports nothing makes this probe print "all load-bearing" for a detector that checks nothing. The miss count is what catches it: one constant cannot make every rule-13 planting invisible, so 3 unseen is read as a blind detector, not as a proven bound.'],
  ['a mutation anchor that no longer exists - the replace is a no-op',
    null,
    [NOOP_MUTATION],
    'the guard that compares the mutated source with the original is the only thing between a renamed constant and a passing test.']
];

if (process.argv.includes('--selftest')) {
  let bad = 0;
  for (const [name, sabotage, mutations, why] of PLANTINGS) {
    let gate = GATE;
    if (sabotage) {
      gate = sabotage(GATE);
      if (gate === GATE) { bad++; console.log(`  selftest FAIL - ${name}: the sabotage changed nothing, so it plants no defect (${why})`); continue; }
    }
    const r = evaluate(gate, mutations);
    if (r.bad > 0) console.log(`  selftest ok   - ${name}: the probe saw it (${r.detail})`);
    else { bad++; console.log(`  selftest FAIL - ${name}: the probe called a blind detector load-bearing (${r.detail}) - ${why}`); }
  }
  if (bad) { console.log(`plan-gate-mutation:selftest FAIL - ${bad} planted blind spot(s) went unreported`); process.exit(1); }
  console.log(`plan-gate-mutation:selftest - ${PLANTINGS.length} plantings, both reported, control clean @measured 2026-12-07 (Linux native, Node ${process.version})`);
  process.exit(0);
}

const result = evaluate(GATE, MUTATIONS, 'plan-gate-mutation');
if (result.bad) { console.log(`plan-gate-mutation: ${result.bad} of ${MUTATIONS.length} mutations went unnoticed - rule 13 has a discriminator nobody can prove`); process.exit(1); }
console.log(`plan-gate-mutation ok - ${MUTATIONS.length} mutations, each caught by name and by miss count, control clean; rule 13's class filter, its probe requirement and its 60-day bar are all load-bearing @measured 2026-12-07 (Linux native, Node ${process.version})`);
