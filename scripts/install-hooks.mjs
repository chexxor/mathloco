#!/usr/bin/env node
// Point this clone's git hooks at the tracked .githooks/ directory, so the
// pre-push gate (scripts/pre-push.mjs) actually runs. `core.hooksPath` is
// per-clone state, so it cannot be committed — every clone runs this once.
// Idempotent: re-running just re-sets the same value.
import { spawnSync } from 'node:child_process';

const result = spawnSync('git', ['config', 'core.hooksPath', '.githooks'], {
  stdio: 'inherit',
});
if (result.status !== 0) {
  console.error('install-hooks: `git config core.hooksPath .githooks` failed.');
  process.exit(1);
}
console.log('install-hooks: core.hooksPath=.githooks (pre-push gate installed for this clone).');
