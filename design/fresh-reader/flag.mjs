// flag.mjs — the one argument reader for the fresh-reader instruments (S135, D519).
//
// Why this exists, measured rather than assumed: `node design/fresh-reader/pass.mjs --model
// strata/qwen3.8-flash-next-q2_0 --capture .design/fresh-reader/round-3-past` printed
// "round 3 pass: exit 1, 0.3s wall, 20 images handed over, 0 numbered questions" @measured
// 2026-11-30 (Linux native, Node 24.22.1) because the parser these four scripts each carried
// copied looked only for `--name=value`. A space-separated flag is the same flag to every other
// tool on this rig, so the run silently fell back to the defaults: the wrong capture directory,
// round 1's output path, the bare model id. The round "ran", wrote a file, and proved nothing.
//
// Two rules here, both enforced by `pass.mjs --selftest`:
//   1. `--name value` and `--name=value` mean the same thing;
//   2. a flag with no value is a mistake, not a default — it throws and names itself.
//
// `arg` is kept as an alias so a script that already calls `arg(...)` reads unchanged.
export function flag(name, dflt, argv = process.argv) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith(`--${name}=`)) return a.slice(name.length + 3);
    if (a === `--${name}`) {
      const next = argv[i + 1];
      if (next === undefined || (next.startsWith("--") && !next.includes("="))) {
        throw new Error(`--${name} was given with no value: either write --${name}=<value> or put the value on the next argument`);
      }
      return next;
    }
  }
  return dflt;
}

export const arg = flag;
