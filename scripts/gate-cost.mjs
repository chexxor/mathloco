#!/usr/bin/env node
// npm run cost:save - freeze the current gate cost as the tracked baseline.
//
// gate-run compares every green run against `design/gate-cost.json` and fails past 2x (D151). This script
// writes that file from the manifests the last run left in `.design/tmp-gate-logs/<set>/manifest.txt`.
// Re-baselining is a deliberate act: do it in a commit that says *why* the new cost is acceptable, because
// the alternative is a gate set that quietly doubles and then gets skipped under time pressure.
//
//   node scripts/gate-cost.mjs            print what the last runs cost vs the baseline, change nothing
//   node scripts/gate-cost.mjs --save     write the baseline from the last runs
//   node scripts/gate-cost.mjs --save --force   save even under a load this rig cannot clear
//
// `--force` moves the load bar only. It never freezes a run that was not fully green: a manifest with a
// failed or skipped step is a different step set (D271), and --force was never meant to mean "ignore that".
//
// A set is only saved when its last run was fully green. A manifest with a failed or skipped step is a
// different step set, and freezing it silently shrinks the baseline (measured 2026-11-10: the browser
// manifest from a run with "5 ok, 1 failed, 1 skipped" would have replaced a 7-step baseline with 5 steps,
// so the next browser run could not be compared with anything). Ruling: D271.
//
// The comparison since D269 is on WORK SECONDS (the sum of the steps' own times), because wall measures the
// box and work measures the set. The `load` field is kept for the same reason: it tells you whether the
// number you are freezing was produced by this repo or by whatever else was running on the rig.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { freezeDecision } from './cost-guard.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const OUT = 'design/gate-cost.json';
const sets = ['deploy', 'browser', 'rig'];

function read(set) {
  const f = `.design/tmp-gate-logs/${set}/manifest.txt`;
  if (!existsSync(root + f)) return null;
  const text = readFileSync(root + f, 'utf8');
  const wm = /—\s*([\d.]+)s wall/.exec(text);
  const sm = /([\d.]+)s of work/.exec(text);
  const whenm = /^# gate-run \w+ set, (\S+)/m.exec(text);
  // The load the run ran under (gate-run writes it into the manifest header). A baseline frozen on a contended
  // box is a bar nobody can clear, so the number travels with the entry rather than being forgotten. Both ends
  // are kept: a gate set run 4-way parallel lifts the 1-minute average itself, so the end reading alone
  // mistakes the repo's own work for someone else's process (measured 2026-11-11, Linux, 16 CPU: a 36.4s
  // deploy run sampled 4.40 -> 7.72 loadavg while `strata-host` sat at 284% CPU).
  const lm = /load ([\d.]+\/\d+cpu) -> ([\d.]+\/\d+cpu)/.exec(text);
  if (!wm) return null;
  // gate-run writes the counts on a line that starts with "# ", so the anchor must allow the hash.
  // With `^\d+` the match never fires and the not-fully-green rule below is dead code (found 2026-11-11).
  const counts = /^#?\s*(\d+) ok, (\d+) failed, (\d+) skipped/m.exec(text);
  const steps = {};
  for (const m of text.matchAll(/^ok\s+(\S+)\s+([\d.]+)s/gm)) steps[m[1]] = Number(m[2]);
  return {
    measuredAt: (whenm ? whenm[1] : '').slice(0, 10),
    wallSecs: Number(wm[1]),
    workSecs: sm ? Number(sm[1]) : null,
    load: lm ? lm[2] : null,
    loadStart: lm ? lm[1] : null,
    ok: counts ? Number(counts[1]) : Object.keys(steps).length,
    failed: counts ? Number(counts[2]) : null,
    skipped: counts ? Number(counts[3]) : null,
    steps,
    stepCount: Object.keys(steps).length,
  };
}

const current = {};
for (const s of sets) {
  const v = read(s);
  if (v) current[s] = v;
  else console.log(`cost: no manifest for the ${s} set (.design/tmp-gate-logs/${s}/manifest.txt) - run \`npm run verify${s === 'browser' ? ':browser' : s === 'rig' ? ':rig' : ''}\` first.`);
}
if (!Object.keys(current).length) {
  console.error('cost: nothing to do - no manifests found.');
  process.exit(1);
}

const base = existsSync(root + OUT) ? JSON.parse(readFileSync(root + OUT, 'utf8')) : {};
for (const [s, v] of Object.entries(current)) {
  const b = base[s];
  const vWork = v.workSecs ?? v.wallSecs;
  const bWork = b ? (b.workSecs ?? b.wallSecs) : null;
  const pct = bWork ? Math.round((vWork / bWork - 1) * 100) : null;
  console.log(
    `${s}: ${vWork}s of work, ${v.wallSecs}s wall, ${v.stepCount} steps (${v.measuredAt}${v.load ? `, load ${v.load}` : ''})` +
      (bWork ? ` vs baseline ${bWork}s (${b.measuredAt}${b.load ? `, load ${b.load}` : ''}, ${b.stepCount ?? Object.keys(b.steps ?? {}).length} steps) = ${pct >= 0 ? '+' : ''}${pct}%` : ' - no baseline yet'),
  );
  for (const [name, secs] of Object.entries(v.steps)) {
    if (b?.steps?.[name] && secs > b.steps[name] * 1.5) console.log(`  ${name}: ${b.steps[name]}s -> ${secs}s`);
  }
  if (b && !b.workSecs) console.log(`  baseline has no workSecs - the first --save writes it, and the comparison stops comparing wall to work.`);
}

// A baseline frozen while the rig is busy is a bar the repo cannot clear: gate-run's own comment records a
// +125% cost FAIL from `strata-host` holding 542% CPU (measured 2026-11-05, Linux, 16 CPU). The load that
// produced the numbers is saved with them, so the next session can tell which half of a delta is the set.
// The rule lives in ONE place - `freezeDecision` in scripts/cost-guard.mjs (**D443**, **D599**) - so the
// guard that compares a run and the saver that freezes a baseline cannot disagree about what "quiet" means.
const LOAD_LIMIT = 6;
if (process.argv.includes('--save')) {
  const saving = {};
  for (const [s, v] of Object.entries(current)) {
    const decision = freezeDecision(v, { loadLimit: LOAD_LIMIT, force: process.argv.includes('--force') });
    if (!decision.ok) {
      console.error(`cost: skipped the ${s} set - ${decision.why}.`);
      if ((v.failed ?? 0) + (v.skipped ?? 0) > 0) {
        const b = base[s];
        console.error(`      Freezing it would write ${v.stepCount} steps${b ? ` over a baseline of ${b.stepCount}` : ''}, so the next run of that set has nothing to be compared against. Run the set green, then save.`);
      } else {
        console.error('      Stop whatever is busy (this rig: `strata-host`), re-run that set, or pass --force and say why in the commit.');
      }
      continue;
    }
    if (process.argv.includes('--force')) console.log(`cost: ${s} frozen under --force: ${decision.why}`);
    saving[s] = {
      measuredAt: v.measuredAt,
      wallSecs: v.wallSecs,
      workSecs: v.workSecs,
      load: v.load,
      loadStart: v.loadStart,
      steps: v.steps,
      stepCount: v.stepCount,
    };   // the ok/failed/skipped counts stay in the manifest; the baseline records only what the guard compares
  }
  if (!Object.keys(saving).length) {
    console.error('cost: nothing saved - every manifest available was produced under a load this rig cannot clear, or by a run that was not fully green.');
    process.exit(1);
  }
  const out = {
    ...base,
    ...saving,
    note: 'tracked baseline for the cost guard in scripts/gate-run.mjs. The comparison is on workSecs - the sum of the time each step took - not wallSecs: wall measures the box, work measures the set (D269). Re-baseline on purpose, in a commit that says why. The `load` and `loadStart` fields are the 1-minute load average / CPU count at the end of that run and before it started: a baseline taken under a high load is a bar the repo cannot clear, so check them before trusting a comparison, and gate-cost.mjs refuses to save when EITHER end of that run is above 6/16cpu without --force - the same both-ends reading `compareCost` uses to decide whether a cost FAIL may bite (**D443**, **D599**). A fully green run can still end above that bar on a quiet box, because the parallelism of the set itself lifts the 1-minute average (measured 2026-11-11, Linux, 16 CPU: 4.40 -> 7.72 across a 36.4s deploy run); --force is for that case and does not bypass the rule that a run with a failed or skipped step is never frozen (D271).',
  };
  writeFileSync(root + OUT, JSON.stringify(out, null, 2) + '\n');
  console.log(`cost: wrote ${OUT} for: ${Object.keys(saving).join(', ')}` + (Object.keys(current).length !== Object.keys(saving) ? ` (skipped: ${Object.keys(current).filter((s) => !saving[s]).join(', ')})` : ''));
}
