# "The cadence heartbeat is still ACTIVE on the instance" — MS43 step (2)

**Symptoms this runbook answers:** "MS43 is blocked and the only thing left is step (2)", "the weekly heartbeat
still fires", "which workflow do I switch off to close the cadence", "can the delegate turn it off for me",
"`n8n-api.mjs` has no `unlink` command", "every n8n URL returns a YunoHost login page".

**Who acts:** the **operator**. Deactivating a workflow on a live instance is a one-way act on infrastructure
this repository does not own (**ADR-0011** step (2), **D42**'s rule that live-infrastructure acts are not
delegated). This file is written so the act takes five minutes and is provably finished; it does not attempt it.

---

## 1. What is live, and what the claim rests on

| Workflow | Id | Last known state | Where that is recorded |
| :-- | :-- | :-- | :-- |
| Mobilizon cadence - weekly heartbeat | `rCSdarhTstt3jILw` | **ACTIVE**, published, activated **2026-11-05**, `settings.errorWorkflow` = the watcher | `docs/adr/0011-retire-the-mobilizon-cadence-integration.md` status line; the relocation record `2026-11-05-rest-door-retention-and-redaction.md` §"Heartbeat is live" (**D213**) |
| Mobilizon cadence - error watcher | `dTvHkp7CmEyVNxgf` | **ACTIVE** (published), **no schedule of its own** - it can only be entered through a watched workflow's failure | `docs/adr/0011-…md` §"what is lost"; `MS43`'s row in `PLAN.md` §Milestones (**D206**) |

Read the table as *the last state anyone could prove from here*, not as current truth. Section 2 is why no
instrument in this repo can refresh it.

## 2. Why this rig cannot read or change it (@measured 2026-12-04)

```bash
curl -sS -o /dev/null -w "%{http_code} %{redirect_url}\n" https://n8n.labradorius.com/api/v1/workflows
# 302 https://labradorius.com/yunohost/sso?r=aHR0cHM6…            @measured 2026-12-03 and again 2026-12-04

node -e 'const k=require("node:fs").readFileSync(".notes/n8n-public-api-token","utf8").trim();
  fetch("https://n8n.labradorius.com/api/v1/workflows/rCSdarhTstt3jILw",{headers:{"X-N8N-API-KEY":k}})
    .then(r=>console.log(r.status, r.headers.get("content-type")))'
# 200 text/html                                                      @measured 2026-12-04
```

The SSO in front of the instance answers the login document for **every** path, API key or not: the key at
`.notes/n8n-public-api-token` (host-local, gitignored, `-rw-------`, 290 b @measured 2026-12-04 by `ls -la`)
is accepted by nothing in front of the door. A `200` there is **not** a workflow document - it is the YunoHost
SSO page, and `JSON.parse` of it is an empty object. Treat a `200` from this rig as a red herring, never as
proof of state.

**Consequence:** no gate, script or probe in this repository can confirm the heartbeat's state. MS43's exit
criterion is therefore a *letter*, not a green run - that is what its row says, and this runbook does not
change it.

## 3. The order, and why it matters

**Deactivate the heartbeat first; clear the link second.** The link lives in the **heartbeat's** settings
(`settings.errorWorkflow`), not in the watcher. Deactivating the heartbeat makes the link inert immediately;
clearing it afterwards leaves no dangling id if the workflow is later archived or deleted in step (3)
(**S158**, **D552** already moved the code out - nothing in this tree references those ids any more except
this file and the ADR).

The watcher cannot fire on its own: it has no schedule, so once the heartbeat is inactive there is nothing
left to invoke it (**D206**).

## 4. The act, in the dashboard

1. Open `https://n8n.labradorius.com/workflows` and pass the YunoHost sign-in.
2. Open the heartbeat by id: `https://n8n.labradorius.com/workflows/rCSdarhTstt3jILw`. Its name should read
   "Mobilizon cadence - weekly heartbeat". If a workflow with that id is not there, stop and report - the
   id, not the name, is what the ADR and this repo name.
3. **Workflow Settings → Active → off** (the toggle labelled *Deactivate*).
4. On the same workflow, **Settings → Error workflow → clear** the field, then Save.
5. Open `https://n8n.labradorius.com/workflows/dTvHkp7CmEyVNxgf` and deactivate it too. Leave it **not**
   archived: archiving is a step (3) decision, and a soft-deleted workflow can be restored from the UI.

## 5. Prove it

- In the dashboard: the workflow list shows both rows as inactive, and **Executions** filtered to
  `rCSdarhTstt3jILw` shows **no run after the day you switched it off**. The heartbeat ran weekly, so the
  absence of a run past that week is the whole proof.
- From a session that *can* pass the SSO (the publisher workspace, not this repo):
  `N8N_API_KEY=… node n8n-api.mjs status` prints, per workflow, `id ACTIVE|inactive name`
  @measured 2026-12-04 by reading `~/Git/mathloco-event-creation/n8n-api.mjs` (the `status` branch prints
  `w.activeVersionId ? "ACTIVE" : "inactive"`). That file has `activate`, `deactivate`, `link` and `retire`,
  and **no `unlink`** @measured 2026-12-04 by `grep -n 'cmd === ' n8n-api.mjs`. Its `update` deliberately
  re-adds a live `errorWorkflow` when the body omits it (the guard at n8n-api.mjs:350-358), so the CLI cannot
  clear the link - step 4 above is a UI act.
- In this repo, the only thing that moves when the letter lands is the **plan row**: `MS43`'s status in
  `.notes/PLAN.md` §Milestones and its `MILESTONES.md` mirror. `npm run check:plan` then checks the two agree.

## 6. What this does *not* do

- It does not delete any code. `integrations/mobilizon-cadence/` left this tree on 2026-12-03 as a
  **relocation, not an erasure** (**S158**, **D552**): 47 files, whole, in `~/Git/mathloco-event-creation`
  (55 tracked files there, `node check.mjs --offline` → 114 tests, 114 pass @measured 2026-12-03).
- It does not restore anything. If the heartbeat must come back, the CLI route is
  `node n8n-api.mjs activate heartbeat`, which **refuses** unless the live copy verifies against the
  reviewed artifact (**D209**) - and that artifact lives in the other workspace, not here.
- It does not close **MS43**. The row stays `blocked` until the operator's letter says the heartbeat is
  deactivated and the watcher unlinked; that sentence is its only exit criterion (**S015**: a blocked row
  names its resume trigger).
