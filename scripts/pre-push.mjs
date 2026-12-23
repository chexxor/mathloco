#!/usr/bin/env node
// Pre-push gate: refuse to push `staging` (or `main`) while `npm run verify` is red.
//
// Why this exists: `staging` auto-deploys on the remote (D674), so a push that CI
// rejects is a push that already shipped a broken build command. `npm run deploy`
// and `npm run preview:deploy` already run verify first; a plain `git push` ran
// nothing. This hook closes that gap at the only moment it can: before the ref
// moves.
//
// Installed by `npm run hooks:install` (sets core.hooksPath to .githooks);
// .githooks/pre-push is a thin shell shim that execs this file. It is deliberately
// NOT in scripts/gate-run.mjs: it runs verify, it does not add a gate, and the
// gate-skeleton audit reads the runner, not hooks.
//
// Protocol (git pre-push): stdin carries one line per ref being pushed:
//   <local-sha> SP <local-ref> SP <remote-sha> SP <remote-ref> LF
// Only pushes whose REMOTE ref is refs/heads/staging or refs/heads/main are
// gated; pushing a feature branch runs nothing (the operator merges by letter,
// and a red feature branch is a normal work state). A ref deletion (local sha
// all zeros) pushes no code, so it is not gated. With no stdin (run by hand via
// `npm run pre-push`) the gated set is assumed and verify runs.
//
// Override for a deliberate push (recorded in the shell history, not the tree):
//   PRE_PUSH_SKIP_VERIFY=1 git push ...
// Dry run (parse stdin, print the decision, run nothing):
//   PRE_PUSH_DRY_RUN=1 node scripts/pre-push.mjs < refs.txt

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const GATED_REMOTE_REFS = new Set(['refs/heads/staging', 'refs/heads/main']);
const ZERO_SHA = /^0+$/;

let stdin = '';
try {
  stdin = readFileSync(0, 'utf8');
} catch {
  stdin = '';
}

const refs = stdin
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    const [localSha, , , remoteRef] = line.split(/\s+/);
    return { localSha, remoteRef };
  });

const gated = refs.filter(
  (r) => r.remoteRef && GATED_REMOTE_REFS.has(r.remoteRef) && !ZERO_SHA.test(r.localSha ?? ''),
);

if (process.env.PRE_PUSH_SKIP_VERIFY === '1') {
  console.log('pre-push: PRE_PUSH_SKIP_VERIFY=1 — gate bypassed by explicit override.');
  process.exit(0);
}

if (refs.length > 0 && gated.length === 0) {
  console.log(
    `pre-push: pushing ${refs.map((r) => r.remoteRef).join(', ')} — not a gated ref, no gate run.`,
  );
  process.exit(0);
}

const targets = gated.length > 0 ? gated.map((r) => r.remoteRef).join(', ') : 'staging/main (manual run)';
console.log(`pre-push: ${targets} — running npm run verify; a red gate aborts the push.`);

if (process.env.PRE_PUSH_DRY_RUN === '1') {
  console.log('pre-push: PRE_PUSH_DRY_RUN=1 — would run: npm run verify');
  process.exit(0);
}

const result = spawnSync('npm', ['run', 'verify'], { stdio: 'inherit' });

if (result.status !== 0) {
  console.error(
    '\npre-push: npm run verify failed — push aborted. Fix the failing gate, re-run ' +
      '`npm run verify`, then push again. (Deliberate override: PRE_PUSH_SKIP_VERIFY=1.)',
  );
  process.exit(1);
}

console.log('pre-push: npm run verify passed — push may proceed.');
