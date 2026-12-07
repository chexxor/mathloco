#!/usr/bin/env node
/**
 * check:threat-model — gate G3 has a file, and every credential this tree reads has a row in it.
 *
 *   npm run check:threat-model                # the gate
 *   npm run check:threat-model:selftest       # plant each defect, require each to FAIL
 *   node scripts/check-threat-model.mjs --show # what the gate is reading, as the gate reads it
 *
 * Why (S206, D601): the plan's gate table names `docs/threat-model.md` as the proof of G3, and G3 blocks
 * "holding, minting or sending any token" — while the rig already held a Cloudflare OAuth session with
 * `workers (write)`, a Discord bot token and a model key. A gate named in a table and absent from the tree
 * is a gate that never runs; `check:plan` checks milestone *statuses*, not whether a gate's artifact exists.
 *
 * Five rules, each with a planting:
 *   FAIL  model-missing            — the file G3 names does not exist
 *   FAIL  credential-uninventoried — a credential-shaped name this tree reads has no row in the model,
 *                                   so a new secret can be introduced without being inventoried
 *   FAIL  row-undated / row-stale  — an inventory row carries no `@measured` date, or one older than 60 days.
 *                                   A credential's home moves; a row nobody re-verified is a row that is wrong
 *   FAIL  inventory-thin           — fewer than FOUR credentials inventoried, on a rig the plan itself says
 *                                   holds at least that many
 *   FAIL  credential-file-open     — a local file that actually carries credential values is readable by
 *                                   group or other (found here: `.dev.vars` at mode 644 @measured 2026-12-07)
 *   INFO  skipped                  — a candidate file that does not exist. A CI clone has no `.notes/` and no
 *                                   `.dev.vars`, so absence is not a failure (clone mode, add-a-gate §4).
 *
 * What it cannot do: it cannot read a token's scope or its expiry. It checks that the claim is *written,
 * dated and located*, and that the files holding the values are not open to the machine.
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const MODEL = 'docs/threat-model.md';
const STALE_DAYS = 60; // the same bar check:figures holds measured prose to
const MIN_ROWS = 4;

// Credential-shaped names, found where credentials are actually referenced, never guessed.
// `TOKENS` in design/grill/*.mjs is a palette variable; requiring the name to contain TOKEN/KEY/SECRET/PASSWORD
// keeps it out, and that is the only reason the rule is shape-based rather than a hand-written list.
const CRED_SHAPE = /(TOKEN|KEY|SECRET|PASSWORD|AUTH)/;

function credentialNames() {
  const names = new Set();
  const files = execSync('git ls-files src scripts docs wrangler.toml .drizzle.env.example', { cwd: root })
    .toString().split('\n').filter(Boolean);
  for (const f of files) {
    let text;
    try { text = readFileSync(root + f, 'utf8'); } catch { continue; }
    for (const m of text.matchAll(/process\.env\.([A-Z0-9_]+)/g)) names.add(m[1]);
    for (const m of text.matchAll(/secret put ([A-Z0-9_]+)/g)) names.add(m[1]);
    for (const m of text.matchAll(/^([A-Z0-9_]+)=/gm)) names.add(m[1]); // .drizzle.env.example keys
  }
  // A host-local .dev.vars is a real credential file on a real rig; a clone has none.
  if (existsSync(root + '.dev.vars')) {
    for (const m of readFileSync(root + '.dev.vars', 'utf8').matchAll(/^([A-Z0-9_]+)=/gm)) names.add(m[1]);
  }
  return [...names].filter((n) => CRED_SHAPE.test(n)).sort();
}

// Local files that hold credential VALUES - not the docs that name a credential, the ones that carry one.
function credentialFiles() {
  const candidates = ['.dev.vars', '.dev.vars.preview', '.drizzle.env', '.env'];
  const out = [];
  for (const p of candidates) {
    if (existsSync(root + p)) out.push({ path: p, mode: statSync(root + p).mode & 0o777 });
  }
  try {
    for (const line of execSync('ls -1 .notes 2>/dev/null', { cwd: root }).toString().split('\n')) {
      const p = `.notes/${line}`;
      if (line && /token|secret|key/i.test(line) && existsSync(root + p)) {
        out.push({ path: p, mode: statSync(root + p).mode & 0o777 });
      }
    }
  } catch { /* no host-local notes in a clone: skip, do not fail */ }
  return out;
}

/** Pure verdict so the selftest can plant every defect without touching the rig. */
function verdict(modelText, names, files, today = new Date()) {
  const findings = [];
  if (modelText === null) {
    findings.push(`model-missing: gate G3 names ${MODEL}; it is not in the tree - write it, or the gate table is a promise a clone cannot check`);
    return findings;
  }

  // A table's credential rows are the lines AFTER its header: the header is the line whose next line is the
  // `|---|` separator, so counting it as a row would let a three-credential model pass a four-row bar.
  // Coverage is read from the FIRST cell - the credential column - because a row that merely cites another
  // credential in its prose is not that credential's inventory row.
  const lines = modelText.split('\n');
  const rows = lines
    .filter((l, i) => l.trim().startsWith('|') && !l.trim().startsWith('|---')
      && !(i + 1 < lines.length && lines[i + 1].trim().startsWith('|---')))
    .map((l) => ({ line: l, cell: l.split('|')[1].trim().toLowerCase() }));

  if (rows.length < MIN_ROWS) {
    findings.push(`inventory-thin: ${MIN_ROWS} credentials are inventoried by the plan's own gate table, the model has ${rows.length} rows`);
  }

  for (const name of names) {
    const row = rows.find((r) => r.cell.includes(name.toLowerCase()));
    if (!row) {
      findings.push(`credential-uninventoried: ${name} is read by this tree but has no row in ${MODEL} §1 - add the row (home, who can use it, blast radius, rotation) before the credential ships`);
      continue;
    }
    const dates = [...row.line.matchAll(/@measured (\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
    if (!dates.length) {
      findings.push(`row-undated: the ${name} row states measurements with no @measured date - a credential's home changes and an undated row cannot be challenged`);
      continue;
    }
    for (const d of dates) {
      const ageDays = (today - new Date(d + 'T00:00:00Z')) / 86400000;
      if (ageDays > STALE_DAYS) {
        findings.push(`row-stale: the ${name} row cites @measured ${d}, ${Math.round(ageDays)} days old (bar ${STALE_DAYS}) - re-run the probe its row names and update the date`);
      }
    }
  }

  for (const f of files) {
    if (f.mode & 0o077) {
      findings.push(`credential-file-open: ${f.path} carries credential values and is mode ${f.mode.toString(8).padStart(3, '0')} (group/other readable) - chmod 600, or delete the file if the rig no longer needs it`);
    }
  }
  return findings;
}

function runGate() {
  const text = existsSync(root + MODEL) ? readFileSync(root + MODEL, 'utf8') : null;
  const findings = verdict(text, credentialNames(), credentialFiles());
  if (findings.length) {
    console.error(`check:threat-model: ${findings.length} finding(s)`);
    findings.forEach((f) => console.error('  ' + f));
    process.exit(1);
  }
  const names = credentialNames();
  console.log(`check:threat-model: ok - ${MODEL} exists, ${names.length} credential-shaped names inventoried (${names.join(', ')}), ${credentialFiles().length} local credential file(s) checked for mode`);
}

function show() {
  console.log(`model: ${MODEL} ${existsSync(root + MODEL) ? 'present' : 'MISSING'}`);
  console.log('credential-shaped names read by the tree:', credentialNames().join(', '));
  console.log('local files holding credential values:', credentialFiles().map((f) => `${f.path} (${f.mode.toString(8).padStart(3, '0')})`).join(', ') || 'none');
  console.log(`stale bar: ${STALE_DAYS} days · minimum credential rows: ${MIN_ROWS}`);
}

// Each planting names the defect the gate is for, and the clean controls keep the gate from being
// green because it can never see anything (D118).
function selftest() {
  const realText = existsSync(root + MODEL) ? readFileSync(root + MODEL, 'utf8') : null;
  if (realText === null) {
    console.error('selftest cannot plant against a model that does not exist - write the file first');
    process.exit(1);
  }
  const realNames = credentialNames();
  // Line-based plantings: a markdown table row is one line. The FIRST cell is targeted, never a substring -
  // the CLAUDE_API_KEY row cites `DISCORD_TOKEN`, so a naive substring filter removes two rows and the
  // planting proves nothing (it did, on the first run of this selftest).
  const cells = (text) => text.split('\n').map((l) => ({ line: l, cell: l.trim().startsWith('|') ? l.split('|')[1] : '' }));
  const dropRow = (text, cell) => cells(text).filter((r) => !r.cell.includes(cell)).map((r) => r.line).join('\n');
  const mutateRow = (text, cell, fn) => cells(text).map((r) => (r.cell.includes(cell) ? fn(r.line) : r.line)).join('\n');

  const cases = [];
  const add = (name, text, names, files, expect) => cases.push({ name, findings: verdict(text, names, files), expect });

  add('control: the shipped model as it is', realText, realNames, credentialFiles(), 0);
  add('plant: model deleted', null, realNames, [], 1);
  add('plant: the DISCORD_TOKEN row removed', dropRow(realText, 'DISCORD_TOKEN'), realNames, [], 1);
  add('plant: a credential-shaped name added to code with no row', realText, [...realNames, 'GATEWAY_SECRET_TOKEN'], [], 1);
  add('plant: the DISCORD_TOKEN row stripped of every @measured date', mutateRow(realText, 'DISCORD_TOKEN', (l) => l.replace(/@measured \d{4}-\d{2}-\d{2}/g, '')), realNames, [], 1);
  // The stale date is COMPUTED, not pinned to a literal: a planting hard-coded to "2026-12-07" becomes a
  // no-op the day the row is re-verified, and a no-op planting prints "ok" for a test that changed nothing
  // (D268's dead-exemption rule).
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
  add(`plant: the DISCORD_TOKEN row stamped ${ninetyDaysAgo}, past the ${STALE_DAYS}-day bar`, mutateRow(realText, 'DISCORD_TOKEN', (l) => l.replace(/@measured \d{4}-\d{2}-\d{2}/g, '@measured ' + ninetyDaysAgo)), realNames, [], 1);
  add('plant: the inventory reduced to 3 credential rows', ['Cloudflare OAuth session', 'CLAUDE_API_KEY', 'CLOUDFLARE_D1_API_TOKEN', 'n8n API key + n8n MCP token'].reduce((t, cell) => dropRow(t, cell), realText), ['DISCORD_TOKEN'], [], 1);
  add('plant: .dev.vars mode 644', realText, realNames, [{ path: '.dev.vars', mode: 0o644 }], 1);
  add('control: a credential file at 600', realText, realNames, [{ path: '.dev.vars', mode: 0o600 }], 0);
  add('control: a candidate file that does not exist is skipped', realText, realNames, [], 0);

  let wrong = 0;
  for (const c of cases) {
    const ok = c.findings.length === c.expect;
    if (!ok) wrong++;
    console.log(`${ok ? 'ok   ' : 'FAIL '} ${c.name} -> expected ${c.expect} finding(s), got ${c.findings.length}${c.findings.length && c.expect ? ': ' + c.findings[0] : ''}`);
  }
  console.log(`check:threat-model:selftest: ${cases.length} cases, ${wrong} wrong`);
  process.exit(wrong ? 1 : 0);
}

const mode = process.argv[2];
if (mode === '--selftest') selftest();
else if (mode === '--show') show();
else runGate();
