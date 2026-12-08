# 0013 — the parity check runs *after* the ship, on the host it just published: `deploy` and `preview:deploy` end with `check:deploy-parity`, and it is not in `verify`

**Status:** accepted, recorded **2026-12-08** (**MS80**, **S208**, **D603**). **This record ships no page and moves
no byte of the site.** It exists because the decision it governs is the one a session makes *while* fixing a stale
page — "add a purge", "cache-bust the fetch", "put the check in `verify` so it always runs" — and by then the script
has already been edited (**G4**'s order: the contract before the adapter). It rests on **D245** (a green gate set says
nothing about what is deployed; production ran a 2026-10-31 artifact for a week behind 22 green steps), **D269** (a
check that is not in the runner runs only when a human remembers it, and a check in the wrong set makes a rig defect
look like a product defect), **S028**/**D291** (three sets, each proving its own thing), **D241**/**ADR-0004**
(`wrangler deploy` *replaces* the trigger set declared in `wrangler.toml`), **D244** (a `staging.` hostname under a
Custom-Domain apex is a **Preview**, provisioned automatically), **D42**/**D124** (every deploy, purge, DNS change and
push is the operator's), **D471** (a rule that reads a handle must be given the handle), **D144** (read the manifest,
not the pipe).

## Context — the artifact a session could undo

Two tracked script lines carry this decision:

```
"deploy":         npm run verify && wrangler deploy && npm run check:deploy-parity
"preview:deploy": npm run verify && wrangler preview --json > .design/preview-deploy.json && node scripts/check-deploy-parity.mjs --preview .design/preview-deploy.json
```

(`package.json:12-13` @measured 2026-12-08.) `check:deploy-parity` is **not** a step in `scripts/gate-run.mjs`, so it
appears in no set. Its reason has to be in **`AGENTS.md`**, because that is the only prose
`gate-skeleton.mjs --audit` reads: the audit marks a `check:`/`probe:`/`review:`/`demo:` script as documented when
its name appears in `scripts/gate-run.mjs` **or** `AGENTS.md`, and nowhere else @measured 2026-12-08 by
`node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit` — before `AGENTS.md` named the pair it printed
`check:deploy-parity` and `check:deploy-parity:selftest` as "no reason given anywhere", and after it prints "named in
prose somewhere" (**D269**). This record and `docs/howto/edge-vs-artifact-parity.md` restate the reason for a human
reader; neither is what the tool checks.

The undo is the natural one. A session that wants "every check to run every time" moves the step into `verify`; a
session that wants a shorter deploy script deletes the third command; a session that wants the stale page to stop
being stale adds a cache purge. Each of those three edits is two lines, and each silently returns a state this repo
has already measured once.

## What was measured before the shape was chosen (2026-12-08, Linux native, Node v24.22.1)

`node scripts/check-deploy-parity.mjs` against the hosts `wrangler.toml` declares, and against
`staging.matheapolis.com`; `node .design/tmp-hostmap.mjs`; `npx wrangler deployments list`. Full outputs:
`.design/tmp-parity-run-config.txt`, `.design/tmp-parity-run-staging.txt`, `.design/tmp-hostmap.txt`.

1. **The cache-bust changes nothing, anywhere.** Every route on every host, plain URL and `?parity=<sha>`:
   byte-identical (`staging.matheapolis.com/` 37,131 b = 37,131 b; `matheapolis.com/` 12,761 b = 12,761 b), and **no
   `age` header is emitted at all**. HTML answers `cache-control: public, max-age=0, must-revalidate`; `/_astro/*`
   answers `public, max-age=31536000, immutable`. Nothing in `src/`, `astro.config.mjs` or `wrangler.toml` sets a cache
   policy — a grep for `cacheControl`/`no-store`/`max-age` across those files returns nothing. So the
   "stale-on-plain / fresh-on-bust" signature that would justify a purge or a cache-key change **does not occur in
   this estate**, and a fix aimed at it would change nothing a visitor sees.
2. **The hosts run three different builds, and a content-hashed asset name proves it in one request.** This build
   writes `dist/client/_astro/Footer.DIn0B2vV.css`. `matheapolis.com` and `minneapolis-math-book-club.chexxor.workers.dev`
   serve `Layout.b_fGKICv.css` (the 2026-10-31 production Worker, `wrangler deployments list` newest entry
   **2026-10-31T00:30:14Z**, version `0633ca4b-f44a-45f1-8b8a-a810fd0cdb1b`); `staging.matheapolis.com` and its
   `workers.dev` twin serve `Footer.CsalHnOR.css`; `74043aa4.matheapolis.com` still serves `Footer.nqxpb8zb.css`, a
   preview published 2026-11-17 (**D428**). None of those three names exists in any build of this tree.
3. **The apex is missing routes, not a refresh.** `matheapolis.com` answers **404** for `/dates`, `/join`, `/past`
   and `/events.ics` — all four with the same 3,729 b error body — while `dist/client` holds a page and a feed for
   each. A calendar subscriber has no live feed at the apex today.
4. **The freshness stamp means two different things.** `src/components/Footer.astro:13` computes
   `data-generated-on` from `new Date()`, so on the request-rendered routes (`/`, `/dates`, **ADR-0012**) it is the
   **day of the request**, and on the four prerendered routes (`/chat`, `/join`, `/past`, `/404`) it is the **day the
   file was built**: measured on one host in one run, `/` printed `2026-12-08` and `/404` printed `2026-12-05`. A
   footer that reads as "fresh today" is the half of the page that proves least.
5. **A feed is data, not a build.** `dist/client/events.ics` and `https://staging.matheapolis.com/events.ics` are
   byte-identical (@measured 2026-12-08 by `cmp`) on a host that is *not* serving this build, because every `DTSTAMP`
   in the file is the publisher's own `20261113T170533Z`.

## The decision, and why each half of it is this shape

1. **The gate runs after the ship, against the host the ship just published, and its exit code is the release's.**
   `verify` proves the artifact. Only a read of the edge proves the ship. Placing parity *after* `wrangler` means a
   deploy that leaves the edge disagreeing fails the command the operator already ran, rather than shipping quietly
   behind a green build. Ordering is load-bearing: `verify` still runs **first** in both scripts, so nothing red
   reaches an edge (**D118**'s consequence — a red step in `verify` makes `npm run deploy` impossible rather than
   un-gated).
2. **It is not in `verify`, and not in `verify:rig`.** `verify` runs offline, on a fresh clone, with no credentials
   and no deploy (**D269**); a gate that needs a deployed host would either skip itself into a permanent green or
   fail every clone. `verify:rig` is for rig-config checks (**S028**, **D291**) and this is not one. Its absence is
   explained in three files so the audit reads a reason rather than drift.
3. **The load-bearing rule is the bundle fingerprint, not the text diff.** A content-hashed asset name belongs to
   exactly one build, so `bundle-disagrees` answers "is *this* build deployed?" in one request per page, and it fired
   on every route of every host measured. `facts-disagree` (G1–G9) is kept because a *different* defect — the wrong
   date painted by the right deploy — is invisible to a byte compare; `bust-disagrees` is kept because it is the one
   rule that names an edge-cache defect, and it must be on hand for the day that class appears rather than
   reconstructed then.
4. **A stamp rule compares with the deploy day, never with the build day, on request-rendered routes** (**ADR-0012**).
   A rule that demanded `data-generated-on == build date` is red on a host serving correctly, and a gate that cries
   wolf gets bypassed inside a week. `stamp-stale` fires only when a rendered page prints a day older than the
   deploy day in the site's own Central zone (`src/config.json`'s `calendar.timezone`, never the rig's local zone,
   **D188**).
5. **The selftest's live half reports; it does not assert.** A deploy is the operator's (**D42**, **D124**), so a
   selftest that required a live host to carry this tree's bytes would be red on a host that is merely not up to
   date, and would tempt a session to deploy in order to make a test pass. The live control asserts the two things
   that need no deploy — the host answers, and plain equals busted — and prints the bundle fingerprint beside it.
6. **Hosts come from `wrangler.toml`, and an override must name the host.** `configHosts()` reads the same
   `routes = [...]` block `wrangler deploy` reads (**ADR-0004**), so the gate cannot be pointed at an edge the deploy
   does not serve. `--host`/`--host=` and `--preview <file>` exist for a Preview, whose hostname no config declares;
   `--preview` with no hostname in the file exits 1 rather than checking nothing.

## The alternatives considered, and what each costs

| option | pros | cons | measured against |
|---|---|---|---|
| **Purge the HTML cache on deploy** (the fix the previous draft of this runbook recommended) | cheap to write; feels like the obvious answer to "the page is old" | **fixes nothing here**: bust equals plain on every route, no `age` header exists, and the revalidation target is itself an old build. A purge is also operator infrastructure, so the delegate cannot run it, and CI cannot either | fact 1 |
| **A cache-key change / force a query key on every HTML route** | would break a genuine cached-copy defect | no defect of that class has been measured in this estate; it would add a rule to every route for an unseen failure mode, and a hashed asset is already un-cacheable-by-design | fact 1 |
| **`Cache-Control` on the HTML, assets left immutable** (the round-7 brief's third candidate) | the only option that turns the measured `cf-cache-status: HIT` on HTML into a TTL and a purge the club *chooses*; free-plan Cache Rules exist (10 rules, proxied DNS) | this tree declares nothing about HTML today (`dist/client/_headers` holds only `/_astro/* immutable`), so it means a new surface; a `max-age` makes every fix invisible by design for its window, which makes the on-page freshness stamp disagree with the artifact and the gate correctly red on a healthy ship; it answers "hold our pages", not "show what we just built" — and today's defect is a deploy that never happened | priced in **D609**; **declined for now**, reopened only by a decision to serve cached HTML deliberately (operator infrastructure, **D42**/**D124**) |
| **Make the stamp honest instead** — a `data-build="<git sha>"` handle, or the prerendered stamp printed on every route | parity becomes readable by a person in the page footer, not only by a gate; costs one attribute | it is a copy-surface change (`S141` order, `check:copy-index`/`check:copy-contract`), and it does not make a deploy that never happened ship | fact 4; **this is the recommended follow-up in D603** |
| **Run parity from CI on a schedule** | catches drift without a ship | CI has no deploy grant, so it can only *report*; a report nobody is required to read is `probe:live` with a timer on it | `AGENTS.md` non-negotiables |

## Consequences a later session must not undo

- The step stays **after** `wrangler`. A parity check that runs before the deploy measures the previous ship.
- The step stays **out of `verify` and `verify:rig`**. Its reason stays in **`AGENTS.md`** — the file the audit
  actually reads — or `node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit` prints it as "no reason given
  anywhere" (**D282**, **D269**; measured 2026-12-08, and the reason is restated here and in the runbook for readers).
- `verify` stays **first**. Do not reorder for speed.
- `wrangler.toml`'s `routes` block stays the only host list the gate reads. Adding a hostname to the dashboard and
  not to the file is how a deploy detaches it (**ADR-0004**, **D241**).
- A deploy is the operator's. The gate can *fail* a ship; it must never be made green by shipping (**D42**, **D124**).
- `74043aa4.matheapolis.com` and any other per-deployment preview URL is a **historical citation**, not the current
  review edge. Cite the named preview host, or re-run the probe.

## What this record does not decide

Whether production gets the deploy that would put a page and a feed behind `/dates`, `/join`, `/past` and
`/events.ics` at the apex (**MS02**, **D42**, **D124**); whether the `staging` Preview is re-published; whether the
`data-build` handle lands; and whether the `stamp` wording in the footer is re-written, which is a copy surface under
**S141**. All four are the operator's calls, each written in `.notes/NEXT.md`'s Operator ToDo with a recommendation.
