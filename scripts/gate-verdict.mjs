#!/usr/bin/env node
// gate-verdict.mjs - the severity verdict for a gate run, as pure data, so it can be tested on its own.
//
// Why this is separate from gate-run.mjs (the cost-guard pattern, D290): the severity arithmetic - what a
// red / yellow / blue exit means for the run's verdict, for the step's dependents, and for the run's exit
// code - could only be exercised by running the whole 224-step set if it lived inside the scheduler. Extracted,
// it has its own selftest (`npm run gate:selftest`): a mechanism that decides whether a ship is blocked ships
// with the proof that it can fail, or it is an assertion, not a detector.
//
// The three severities, as S240 rules them (operator letter 2026-12-19):
//   RED    - hard gate. A finding fails the run, blocks its dependents, blocks merge.
//   YELLOW - soft gate. A finding passes the run and merge but is named; a persistent yellow carries a written
//            waiver with a named trigger; no auto-escalation.
//   BLUE   - informational. A finding passes the run and merge but is named - the probe class given a tier.
//
// The default tier is RED, so a step that carries no tier behaves exactly as it did before this ruling: the
// mechanism can land before every tag is applied without changing a single verdict.
//
//   node scripts/gate-verdict.mjs --selftest    plant each verdict class and require the named outcome

/** The three severities, in the order S240 names them. */
export const TIERS = Object.freeze(['red', 'yellow', 'blue']);

/** A step with no tier is red - the pre-S240 behaviour, kept as the default so the change is additive. */
export const DEFAULT_TIER = 'red';

/**
 * Resolve a step's tier. A missing tier is the default (red); a tier OUTSIDE TIERS is a defect, not a silent
 * red - a typo like 'warn' or 'soft' would otherwise quietly re-tier a gate, so it throws by name.
 */
export function resolveTier(step) {
  const t = step?.tier ?? DEFAULT_TIER;
  if (!TIERS.includes(t)) {
    throw new Error(`gate-verdict: step ${step?.name ?? '?'} carries tier "${t}", not one of ${TIERS.join(' / ')}`);
  }
  return t;
}

/**
 * Is a need satisfied, for the purposes of the steps that depend on it?
 * A need is satisfied when it succeeded (code 0) OR it is yellow/blue - those ran and were named, whatever
 * their exit. Only a RED need's failure leaves dependents unsatisfied, so only a red failure skips children
 * (ruling 3a: a yellow or blue failure still runs the steps that need it).
 */
export function needSatisfied(result, tier) {
  if (!result) return false;            // not run yet
  if (result.code === 0) return true;   // succeeded
  return tier !== 'red';                // yellow/blue ran and failed -> still satisfied for children
}

/**
 * Classify ONE step result against its tier - the single home of the state decision, shared by the
 * runner's live print and the set verdict below, so a step can never be printed as one state and
 * counted as another.
 * @param {{name:string, code:number, skipped?:boolean}} result
 * @param {string} tier  the step's resolved tier (red / yellow / blue)
 * @param {{trigger:string, recorded?:string}} [waiver]  the step's waiver, if it carries one
 * @returns {{state:'ok'|'fail'|'warn'|'info'|'skipped', line:string}}
 */
export function classify(result, tier, waiver) {
  if (result.skipped) return { state: 'skipped', line: `SKIP ${result.name}` };
  if (result.code === 0) return { state: 'ok', line: `ok   ${result.name}` };
  if (tier === 'red') return { state: 'fail', line: `FAIL ${result.name} (exit ${result.code})` };
  if (tier === 'yellow') {
    return waiver
      ? { state: 'warn', line: `WARN ${result.name} (waived: ${waiver.trigger})` }
      : { state: 'warn', line: `WARN ${result.name} (unwaived - record a waiver with a named trigger)` };
  }
  return { state: 'info', line: `INFO ${result.name} (exit ${result.code})` };
}

/**
 * The pure verdict over a set of step results.
 * @param {Array<{name:string, code:number, secs:number, skipped?:boolean}>} results
 * @param {(name:string)=>string} [tierOf]  name -> tier (default: every step red)
 * @param {Object<string,{trigger:string, recorded?:string}>} [waivers]  named triggers for persistent yellows
 * @returns {{lines:string[], ok:number, warn:number, info:number, failed:number, skipped:number, exitCode:number}}
 */
export function verdict(results, tierOf = () => DEFAULT_TIER, waivers = {}) {
  const lines = [];
  let ok = 0, warn = 0, info = 0, failed = 0, skipped = 0;
  for (const r of results) {
    const { state, line } = classify(r, tierOf(r.name), waivers[r.name]);
    lines.push(line);
    if (state === 'ok') ok++;
    else if (state === 'fail') failed++;
    else if (state === 'warn') warn++;
    else if (state === 'info') info++;
    else skipped++;
  }
  // A run exits non-zero only on a hard failure or a skip - the two things that mean an artifact was never
  // measured. A warn or an info is named, not blocking (S240).
  return { lines, ok, warn, info, failed, skipped, exitCode: failed || skipped ? 1 : 0 };
}

// --- selftest: plant each verdict class and require the named outcome -------------------------------
if (process.argv.includes('--selftest')) {
  let cases = 0, wrong = 0;
  const check = (name, expect, actual) => {
    cases++;
    const pass = JSON.stringify(expect) === JSON.stringify(actual);
    if (!pass) { wrong++; console.log(`FAIL ${name}  expected ${JSON.stringify(expect)}, got ${JSON.stringify(actual)}`); }
    else console.log(`ok   ${name}`);
  };
  const checkThrows = (name, fn) => {
    cases++;
    let threw = false;
    try { fn(); } catch { threw = true; }
    if (!threw) { wrong++; console.log(`FAIL ${name}  expected a throw, got none`); }
    else console.log(`ok   ${name}`);
  };

  // every step carries a tier: explicit resolves, missing defaults to red, an out-of-vocabulary tier throws
  check('tier: an explicit yellow resolves', 'yellow', resolveTier({ name: 'a', tier: 'yellow' }));
  check('tier: an explicit blue resolves', 'blue', resolveTier({ name: 'a', tier: 'blue' }));
  check('tier: a missing tier defaults to red', 'red', resolveTier({ name: 'a' }));
  checkThrows('tier: an out-of-vocabulary tier throws, not a silent red', () => resolveTier({ name: 'a', tier: 'warn' }));

  // 3a: a yellow or blue failure still runs its children; only a red failure skips them
  check('need: a yellow failure satisfies its children (they run)', true, needSatisfied({ code: 1 }, 'yellow'));
  check('need: a blue failure satisfies its children', true, needSatisfied({ code: 1 }, 'blue'));
  check('need: a red failure does NOT satisfy (children skip)', false, needSatisfied({ code: 1 }, 'red'));
  check('need: a success satisfies whatever the tier', true, needSatisfied({ code: 0 }, 'red'));
  check('need: a need that never ran does not satisfy', false, needSatisfied(null, 'red'));

  // yellow passes the run and is named; the run's exit stays 0
  const vYellow = verdict([{ name: 'y', code: 1, secs: 1 }], (n) => (n === 'y' ? 'yellow' : 'red'));
  check('verdict: a yellow fail -> warn 1, failed 0, exit 0',
    { warn: 1, failed: 0, exitCode: 0 }, { warn: vYellow.warn, failed: vYellow.failed, exitCode: vYellow.exitCode });

  // red fails the run and the exit
  const vRed = verdict([{ name: 'r', code: 1, secs: 1 }], () => 'red');
  check('verdict: a red fail -> failed 1, exit 1',
    { failed: 1, exitCode: 1 }, { failed: vRed.failed, exitCode: vRed.exitCode });

  // blue passes the run and is named
  const vBlue = verdict([{ name: 'b', code: 1, secs: 1 }], () => 'blue');
  check('verdict: a blue fail -> info 1, exit 0',
    { info: 1, exitCode: 0 }, { info: vBlue.info, exitCode: vBlue.exitCode });

  // 4a: a waived yellow names its trigger; an unwaived one asks for a waiver
  const vWaived = verdict([{ name: 'y', code: 1, secs: 1 }], () => 'yellow', { y: { trigger: "the operator's R1 ruling" } });
  check('verdict: a waived yellow names the trigger', true, vWaived.lines[0].includes('waived: the operator\'s R1 ruling'));
  const vUnwaived = verdict([{ name: 'y', code: 1, secs: 1 }], () => 'yellow');
  check('verdict: an unwaived yellow asks for a named trigger', true, vUnwaived.lines[0].includes('unwaived'));

  // classify is the single home of the state decision: the runner prints through it, the verdict counts
  // through it, and the two can never disagree about a step's state
  check('classify: a green step is ok', { state: 'ok', line: 'ok   a' }, classify({ name: 'a', code: 0 }, 'red'));
  check('classify: a red fail fails', 'fail', classify({ name: 'a', code: 1 }, 'red').state);
  check('classify: a yellow fail warns, unwaived', true,
    classify({ name: 'a', code: 1 }, 'yellow').line.includes('unwaived - record a waiver with a named trigger'));
  check('classify: a yellow fail with a waiver names the trigger', true,
    classify({ name: 'a', code: 1 }, 'yellow', { trigger: 'the operator\'s R1 ruling' }).line.includes('waived: the operator\'s R1 ruling'));
  check('classify: a blue fail is info', { state: 'info', line: 'INFO a (exit 1)' }, classify({ name: 'a', code: 1 }, 'blue'));
  check('classify: a skipped step is skipped whatever its tier', 'skipped', classify({ name: 'a', code: 1, skipped: true }, 'red').state);

  // a clean run exits 0; a skip exits 1 (an artifact that was never measured)
  check('verdict: all green -> exit 0', 0, verdict([{ name: 'a', code: 0, secs: 1 }], () => 'red').exitCode);
  check('verdict: a yellow + a clean step -> exit 0 (named, not blocking)', 0,
    verdict([{ name: 'y', code: 1, secs: 1 }, { name: 'a', code: 0, secs: 1 }], (n) => (n === 'y' ? 'yellow' : 'red')).exitCode);
  check('verdict: a skip -> exit 1', 1, verdict([{ name: 'a', code: 0, secs: 0, skipped: true }], () => 'red').exitCode);
  check('verdict: a red fail alongside a yellow -> exit 1 (red wins)', 1,
    verdict([{ name: 'y', code: 1, secs: 1 }, { name: 'r', code: 1, secs: 1 }], (n) => (n === 'y' ? 'yellow' : 'red')).exitCode);

  console.log(`\ngate-verdict selftest - ${cases} cases, ${wrong} wrong`);
  process.exit(wrong ? 1 : 0);
}