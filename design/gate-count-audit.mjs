// design/gate-count-audit.mjs — does every gate description's planted-case count match the
// count its own selftest printed in the last recorded run?
//
//   node design/gate-count-audit.mjs            # reads the logs the last run left behind (D144)
//
// Why this exists: `scripts/gate-run.mjs`'s `desc` strings are the only live list of what each
// gate proves, and they carry counts of plantings. The plantings live in the script; the
// description is a copy of a measurement. 13 descriptions named a number the selftest did not
// print @measured 2026-12-02 by this probe (D543). The rule is that a selftest's plantings, the
// runner's parenthetical and every doc quoting the number move in the same commit; this is the
// instrument that checks the rule in under a second, with no build and no browser.
//
// It is a probe, not a gate (D269): it exits 0 even when it finds drift, because the fix is a
// prose edit a human should see. Run it before quoting "the gate can still fail (N plantings)".
//
// Limitation worth naming: the comparison is against the LAST recorded run. After a checkout of a
// branch nobody has run `verify` on, the logs describe a different tree's selftests — the probe
// prints NO LOG or a mismatch and cannot tell which. Run `npm run verify` first if the tip is new.
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const RUNNER = 'scripts/gate-run.mjs';
const LOG_DIRS = ['.design/tmp-gate-logs/deploy', '.design/tmp-gate-logs/browser', '.design/tmp-gate-logs/rig'];

const src = readFileSync(resolve(RUNNER), 'utf8');
let steps = 0, withCount = 0, drift = 0, noLog = 0;

for (const line of src.split('\n')) {
  const nm = line.match(/name:\s*['"]([^'"]+:selftest)['"]/);
  if (!nm) continue;
  steps++;
  const name = nm[1];
  const claimed = (line.match(/\((\d+)\s+cases/i) || [])[1];
  if (!claimed) continue; // a description that makes no count claim cannot drift
  withCount++;
  let out = '';
  for (const d of LOG_DIRS) {
    const p = resolve(d, name + '.txt');
    if (existsSync(p)) out += readFileSync(p, 'utf8');
  }
  if (!out) { noLog++; console.log(`NO LOG   ${name} claims ${claimed} cases; no run output on disk`); continue; }
  const seen = new Set();
  for (const l of out.split('\n')) {
    if (!/(case|planting|caught|wrong)/i.test(l)) continue;
    for (const n of l.match(/\d+/g) || []) seen.add(Number(n));
  }
  if (!seen.has(Number(claimed))) {
    drift++;
    const last = out.split('\n').filter((x) => /(case|caught|planting)/i.test(x)).slice(-1)[0] || '';
    console.log(`DRIFT    ${name}: description says ${claimed}, the run printed ${last.trim().slice(0, 90)}`);
  }
}
console.log(`${steps} selftest steps in the runner; ${withCount} carry a count; ${withCount - drift} match their own run; ${drift} drift; ${noLog} with no log on disk`);
console.log(`Probe, not a gate: exits 0. @measured ${new Date().toISOString().slice(0, 10)} (Linux native, Node ${process.version}): ${steps} steps, ${withCount} counts, ${drift} drift, against the deploy + browser + rig logs on disk right now - the figures are read from this run, not typed, because a count written in prose here rots the moment a gate is added (pitfall: 'A selftest count in a description hard-codes a number that decays').`);
