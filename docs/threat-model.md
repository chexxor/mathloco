# Threat model — every credential this rig holds, what it can do, and who may use it

**This is gate G3** (`AGENTS.md` §Gates, `.notes/PLAN.md` §Gates), the file that was the only gate in the plan
whose artifact did not exist while the credentials it governs already did. Written **2026-12-07**, on **MS07**.
Kept honest by `npm run check:threat-model` and `npm run check:threat-model:selftest`, which run in
`npm run verify:rig` — rig tooling, not shipped bytes (**S028**, **D291**) — under ruling **S206**, reasoning in **D601**.

Every row carries the command that measured it and the date it was measured. That is not decoration: this file's
failure mode is a credential moving homes and the file still saying it is where it used to be.

## 0. The rule G3 states

> **No credential is minted, held or sent on this project before this file names it.**

Honest about its own history: the three credentials in §1 already existed when this rule was written — the
Cloudflare OAuth session, the Discord bot token and the Claude key were minted before G3 had a file
(**D58**, **D42**). So the rule binds from here: **a new credential needs a row in §1 before it is created**,
and `check:threat-model` is what makes that enforceable rather than aspirational — a credential-shaped name
read by code with no row here is a finding.

The second half of the rule, "none is held or sent before this file exists", also means: **this file names
values nowhere.** It gives homes, not contents. That is what `check:docs-no-secrets` enforces on the tracked
corpus — **52 tracked docs, 0 assignment-shaped credentials** @measured 2026-12-07 by
`node scripts/check-docs-no-secrets.mjs`, this file being the 52nd.

## 1. The inventory

| credential | where it lives | can this seat use it? | what it can do (blast radius) | rotate by |
|---|---|---|---|---|
| **Cloudflare OAuth session** (`wrangler`) | `~/.config/.wrangler/config/default.toml`, host-global, mode `600`, outside the repo @measured 2026-12-07 by `ls -la ~/.config/.wrangler/config/default.toml` | **yes** — `npx wrangler whoami` answers with a logged-in session for `chexxor@pm.me` carrying **30 scope entries** @measured 2026-12-07 by `npx wrangler whoami` (its token-permissions block): `user (read)`, `offline_access`, `k2.read`, `k2.write`, `account (read)`, `workers (write)`, `workers_kv (write)`, `workers_routes (write)`, `workers_scripts (write)`, `workers_tail (read)`, `d1 (write)`, `pages (write)`, `zone (read)`, `ssl_certs (write)`, `ai (write)`, `ai-search (write/run)`, `agent-memory (write)`, `queues (write)`, `pipelines (write)`, `secrets_store (write)`, `artifacts (write)`, `flagship (write)`, `containers (write)`, `cloudchamber (write)`, `connectivity (admin)`, `email_routing (write)`, `email_sending (write)`, `browser (write)`, `challenge-widgets.write` | the largest single capability on the rig, and **wider than the deploy**: the same token can write the **D1 databases** (`d1 (write)`), the **zones and certificates** (`zone (read)`, `ssl_certs (write)`), **email routing** and **secrets** (`email_routing (write)`, `secrets_store (write)`). `wrangler deploy` replaces the trigger set with what `wrangler.toml` declares, so a wrong deploy detaches the apex — see `wrangler.toml`'s own warning | `npx wrangler logout`, then re-login in the dashboard flow; a scoped dashboard token is the narrower alternative (§4a) — the OAuth grant is not limited to the Worker |
| **`DISCORD_TOKEN`** | production Worker secret (`wrangler secret put DISCORD_TOKEN`), **and** a host-local copy in `.dev.vars` (gitignored at `.gitignore:42`) | **yes** — `npm run check:discord` reads it straight from `.dev.vars`; it is deliberately outside `verify` because it needs credentials @measured 2026-12-07 by `node scripts/check-docs-no-secrets.mjs` and by `git grep -n DISCORD_TOKEN scripts` | acts as the club's Discord bot: read the guild, post as the club | `npm run cf:secrets:list` to see what is set, then Discord dashboard → regenerate → `wrangler secret put DISCORD_TOKEN` **and** the `.dev.vars` copy together |
| **`CLAUDE_API_KEY`** | production Worker secret, and a copy in `.dev.vars` — both named, neither valued @measured 2026-12-07 by `npm run cf:secrets:list` (2 entries: this and `DISCORD_TOKEN`) and a length-only read of `.dev.vars` | **yes** — `npm run check:ai` uses it and spends one model call; also deliberately outside `verify` | spends the operator's money on a model; the operator's stated ceiling is **$1/month** (**D32**) | regenerate at the provider, `wrangler secret put CLAUDE_API_KEY`, update `.dev.vars` |
| **`CLOUDFLARE_D1_API_TOKEN`** (drizzle-kit's `d1-http`) | **not held on this rig** — `.drizzle.env` does not exist, only `.drizzle.env.example` @measured 2026-12-07 by `ls .env .drizzle.env .dev.vars.preview` | no | `db:studio:prod`, `db:pull:prod`, `db:studio:preview` cannot run from here; nothing in `verify` needs it (`db:check` opens no database) | mint at `dash.cloudflare.com/profile/api-tokens`, scoped to the two databases, never a Global API key (the example file says so) |
| **n8n API key + n8n MCP token** | `.notes/n8n-public-api-token` (290 b) and `.notes/n8n-mcp-token` (273 b), both mode `600`, both gitignored (`.gitignore:62`) @measured 2026-12-07 by `stat -c '%a %n'` | **no, today** — every path under `n8n.labradorius.com` returns **302 → `/yunohost/sso`**, key or not @measured 2026-12-07 by `curl -sS -o /dev/null -w "%{http_code} %{redirect_url}" https://n8n.labradorius.com/api/v1/workflows`, matching the 2026-12-03 and 2026-12-04 readings in `docs/howto/cadence-heartbeat-still-live.md` | if the door ever opens: write access to the workflows that run on the host holding the club's calendar password — i.e. the ability to change what the automation does, not just read it | roll in the n8n dashboard; the id in `PLAN.md` and the runbook stays valid, the value does not |
| **Mobilizon account password, `NTFY_TOKEN`** | on the n8n host as environment variables — **not in this tree**. The workflow JSONs reference the *names* only; the scheduler workspace's own gate fails a build if anything credential-shaped reaches a workflow body @measured 2026-12-07 by reading `~/Git/mathloco-event-creation/docs/security.md` and grepping `MOBILIZON_` and `NTFY_` in `~/Git/mathloco-event-creation/n8n/*.json` | no | publishing, editing and deleting the club's public calendar — the calendar people show up to | the operator, on that host |
| **GitHub Actions token** | minted per run by the runner | read-only by construction: `permissions: contents: read`, `persist-credentials: false` @measured 2026-12-07 by reading `.github/workflows/ci.yml` | nothing write-side; CI holds no Cloudflare credentials, so a green CI run deploys nothing | nothing to do — it is ephemeral |

## 2. Three things that look like access and are not

1. **The n8n API is not reachable from this seat.** A `200` from `n8n.labradorius.com` is the YunoHost sign-in
   page, not a workflow document (**§2** of `docs/howto/cadence-heartbeat-still-live.md`). Treating it as proof
   of state is the trap this file exists to name.
2. **CI holds nothing.** `.github/workflows/ci.yml` runs `verify` and `verify:rig` with no Cloudflare, Discord
   or model credentials (**D288** pinned its actions to SHAs precisely so the run is reproducible without secrets).
3. **Tracked files contain no credential values.** `git grep -oE 'sk-[A-Za-z0-9]{8,}|cf_[A-Za-z0-9]{10,}|eyJ[A-Za-z0-9_-]{20,}'` hits **16** tracked files @measured 2026-12-07, none of them a key: **12** are `data:image/…;base64` specimens in `design/grill/` and `design/ms45-variations/specimen.html`, **1** is the npm `integrity` hashes in `package-lock.json`, **2** are the vendored IBM Carbon references `design/refs/carbon/feedback-notices-status.md` and `design/refs/carbon/overlay-surfaces.md`, whose hits are the CSS class names `sk-critical` and `sk-generated`, and **1** is this file, quoting those same two class names in the sentence you are reading — a model that counts its own hit is the only honest denominator. A shape grep is only as good as its denominator, so the count is printed with the command that produced it. The gate that polices the dangerous shape is `check:docs-no-secrets`: it reads the **shape** (a credential-named token followed by `:` or `=` and eight or more value characters), not the word — because the four runbooks that name credentials most do so **67**, **53**, **48** and **37** times, while the other **12** of the **16** files in `docs/howto/` sit at **19** or fewer, ten of them at **12** or fewer @measured 2026-12-07 by `grep -oiE 'token|key|secret|password' docs/howto/<file>.md | wc -l` per file. A rule keyed to the word would have been switched off within a day (**D459**).

## 3. What is public on purpose

These are resource ids, not credentials, and masking them in one file and not another is theatre (**D456**):
the Cloudflare account id, the two D1 database ids and the KV namespace ids are in tracked `wrangler.toml`; the
Discord guild snowflake is in `wrangler.toml` **by decision** — it was mis-set in a dashboard field, and putting
it where it can be diffed is what let the "Unknown Guild" bug be found at all.

The operator's open question — whether the account id should be masked anyway — is recorded here and unruled.

## 4. Where this model is weakest

**a. The seat that is not allowed to deploy holds a token that can deploy — and much more.** **D42** says the
production deploy is the operator's act. That is a **social** rule; the measured state is a wrangler OAuth
session on this machine holding **30 scopes**, of which the ones that reach past the Worker are `d1 (write)`,
`ssl_certs (write)`, `zone (read)`, `email_routing (write)`, `email_sending (write)`, `secrets_store (write)`
and `connectivity (admin)` @measured 2026-12-07 by `npx wrangler whoami`. Options, ranked:

- **Keep it** (recommended). The rig needs `cf:secrets:list`, `probe:cpu` and the deploy-time `check:deploy`
  to speak about the live Worker, and a re-login per session costs more than it protects. Mitigation: the
  grant rule in `AGENTS.md` §Non-negotiables, and every deploy path runs `verify` before any `wrangler` call.
- **Revoke after each operator deploy.** Pro: no ambient write capability. Con: the rig loses the ability to
  *verify* what is deployed, which is exactly what `probe:live` and `check:deploy` exist to check (**D245**).
- **Replace with a scoped dashboard token limited to this Worker.** Pro: narrower blast radius, auditable.
  Con: wrangler's OAuth is what makes `preview` and `--env preview` work; a scoped token is a new credential,
  and **§0** requires a row before it is minted — this is that row, waiting for the operator's letter.

Measurement that would change the ranking: whether `wrangler` can complete a deploy and a preview with a
scoped token from this rig. Nobody has tried.

**b. `.dev.vars` was group- and other-readable.** It holds the club's Discord bot token (**72** chars), the
Claude key (**106** chars) and the guild snowflake (**19** chars) @measured 2026-12-07 by
`awk -F= '{print $1, length($2)}' .dev.vars` — lengths only, never the values. Its mode is `600` now, and the
change is dated by the file's own metadata: `stat -c '%z %a' .dev.vars` @measured 2026-12-07 reads
`2026-12-07T16:12` and `600`. `check:threat-model` now fails any credential-bearing local file that is group-
or other-readable, so this cannot silently re-open — the mode check runs on `.dev.vars`, `.dev.vars.preview`,
`.drizzle.env`, `.env` and every file in `.notes/` whose name contains `token`, `secret` or `key`.

**c. No credential on this rig expires.** The wrangler token carries `offline_access` @measured 2026-12-07;
the Discord and Claude keys have no scheduled rotation. The counterweight is the date on every row here:
`check:threat-model` fails a row whose `@measured` date is older than **60 days** — the same bar
`check:figures` applies to measured claims in tracked prose (**D151**) — so a row nobody has re-verified in
two months is a row nobody should trust, and the gate says so by naming the row.

**d. The Discord token's real scope is unmeasured from here.** `check:discord` can name the guilds a token
sees, but it needs the token and is outside `verify` by design. Until it is run, §1's "read the guild, post as
the club" is the *capability class*, not a measured grant.

**e. Two n8n tokens sit in `.notes/` for a door that is closed.** They are not deleted because the runbook's
exit criterion for **MS43** is a letter, not a run. Trigger to clear them: the operator's **MS43** letter (§4 of
`docs/howto/cadence-heartbeat-still-live.md`).

## 5. Rotation ladder

```bash
npm run cf:secrets:list                 # what the production Worker actually holds (names only)
npm run cf:secrets:list:preview         # the same for a Preview — the classic wrong-place bug
npx wrangler secret put DISCORD_TOKEN   # production scope; a Preview needs `preview base-config secret put`
npx wrangler logout                     # end the OAuth session on this machine
chmod 600 .dev.vars                     # the mode this rig was found in wrong
```

The ordering rule is in `docs/howto/deploy-and-secrets.md`: production secrets, Preview base config, and
individual Previews are **three stores**, and a value put in one is invisible to the others.

## 6. What `check:threat-model` can and cannot prove

It proves four things, each with plantings in its selftest:
1. the file exists (G3 is a file, so a deleted file is a failed gate);
2. every credential-shaped name this tree reads — `process.env.X`, `wrangler secret put X`, the keys in
   `.drizzle.env.example`, the keys in a local `.dev.vars` when one exists — has a row here, so a credential
   cannot be introduced without being inventoried (**4** such names read by the tree today: `CLAUDE_API_KEY`,
   `CLOUDFLARE_D1_API_TOKEN`, `DISCORD_TOKEN`, `NTFY_TOKEN` @measured 2026-12-07 by
   `node scripts/check-threat-model.mjs --show`);
3. the inventory is not hollow — fewer than **4** rows on a rig the plan itself says holds at least that many
   is a finding;
4. every credential-bearing local file that actually exists on the rig is mode `600` — a missing file (a CI
   clone has no `.notes/` and no `.dev.vars`) is skipped, not failed; **3** such files exist here
   @measured 2026-12-07: `.dev.vars`, `.notes/n8n-public-api-token`, `.notes/n8n-mcp-token`.

It cannot prove scope, expiry, or whether a token still works. Those need the live dashboard, which is the
operator's access (**D42**), and each such claim in §1 says which of the two it is.
