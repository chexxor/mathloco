# 0012 — the date window is computed at request time on `/` and `/dates`: two routes leave the static-asset path, and the gates audit a rendered snapshot instead of the emitted file

**Status:** accepted, recorded **2026-11-29**. **This record ships nothing.** At the commit that lands it, every
page route still carries `export const prerender = true;` and `dist/client/dates/index.html` still exists. The
record comes first because the decision it governs is the one a session makes *while* fixing a date, and by then
the code is already written (**G4**'s order: the contract before the adapter). It rests on **ADR-0010** (event
data arrives as a handoff commit; this repo reads `data/events.json` and never fetches), **D73** (nothing here
fetches, so the only honest claim is which read a date came from and when), **D431** (an age-form stamp is refused),
**D245** (a green gate set says nothing about what is deployed), **D42**/**D124** (every deploy is the operator's),
and **D479** (a gate is re-derived, never bypassed).

## Context — the artifact a session could undo

Every page route in this tree is prerendered: `404.astro`, `chat.astro`, `dates.astro`, `index.astro`,
`join.astro`, `past.astro` and `events.ics.ts` each declare `prerender = true` @measured 2026-11-29 by
`grep -n "prerender" src/pages/*.astro src/pages/*.ts`. A prerendered page is a **photograph**: the window
`scheduleWindow(rows, todayIn())` in `src/lib/event-window.mjs` runs at build time, and the answer is baked into
the bytes that sit in `dist/client` and are served from the Worker's `ASSETS` binding. "Upcoming" therefore means
*"upcoming on the day somebody last ran `npm run deploy`"*, not *"upcoming today"*.

The probe that prices it, `node .design/window-freeze.mjs` @measured 2026-11-29 (Linux native, Node 24.22.1): the
artifact built on **2026-11-29** paints **5** distinct date handles (`2026-11-21`, `2026-11-25`, `2026-12-05`,
`2026-12-09`, `2026-12-19`). Re-run against the site's *own* rule on a later clock, the same file says:

| clock | `scheduleWindow()` says | the frozen artifact still paints | already past |
|---|---|---|---|
| +7 days (2026-12-06) | 2 open rows | 5 | 3 |
| +14 days (2026-12-13) | 1 open row | 5 | 4 |
| +30 days (2026-12-29) | 0 open rows | 5 | 5 |
| +60 days (2027-01-28) | 0 open rows | 5 | 5 |

Nothing in the gate set sees this. `check:ics`'s `stale-snapshot` rule (**D471**) reads the **file's** harvest
stamp (`source.fetchedAt`, 2026-11-13 as of this writing, 16 days old @measured 2026-11-29, red past 21 days),
not the page's clock. A page can be built from fresh data and still assert a date that has finished, because the
assertion lives in the artifact rather than in the request.

The admission test in `docs/adr/README.md` holds on all three conditions:

1. **Named tracked artifacts.** `export const prerender` in `src/pages/index.astro` and `src/pages/dates.astro`;
   the route→file resolver in `design/emitted-routes.mjs`; the render instrument `scripts/review-render.mjs`'s
   sibling; the step list in `scripts/gate-run.mjs`. Reversing the decision is a two-line diff plus a resolver
   edit, each with a file and a line.
2. **The reason is not recoverable from the artifact.** `prerender = false` on a page says nothing about *why* a
   route that has been static since **D238** stopped being static, or why the snapshot lives outside
   `dist/client`. The comment next to the flag is where a session will look — and comments rot; a record does not.
3. **A future session could undo it by accident.** The natural refactor is the obvious one: a page is slow, a
   session sees `prerender = false`, "fixes" it back to `true` for the free unlimited static path, and the site
   silently returns to photographing the calendar. That is exactly the failure **D245** measured once already:
   production served a **2026-10-31** artifact for a week with **22** gates green.

## Decision

1. **`/` and `/dates` render at request time.** Both declare `prerender = false`; the window is computed from the
   visitor's clock through `todayIn()` (`src/lib/events.mjs`), which reads `new Date()` inside the Worker. No
   route fetches anything (**ADR-0010**, **D73**), and no new Cloudflare binding is created — the rows are still
   `data/events.json`, committed by the publisher.
2. **The degradation trigger is structural, not chronological.** The page changes state when the window holds
   **zero future rows**, never when the artifact is old. Age does not change the page; a finished calendar does.
   When there is no date ahead, the hero and `/dates` say so and hand the visitor to the platforms the club
   actually posts on, at control weight — the same `RSVP_PLATFORMS` list every date surface already uses
   (**S128**, **D511**). `check:ics`'s 21-day `stale-snapshot` rule stays a hard red gate (**D471**): the file's
   freshness and the page's honesty are two different instruments, and both are needed.
3. **Every gate keeps auditing a real page.** The build emits no file for a rendered route @measured 2026-11-30:
   setting `prerender = false` in `src/pages/dates.astro` **and** `src/pages/index.astro`, running `npm run build`
   (exit 0) and listing the artifact leaves **neither** `dist/client/dates/` **nor** `dist/client/index.html`,
   while `node .design/ssr-cost.mjs` renders those same routes through `dist/server/entry.mjs` and gets
   **200 / 39,913 b** and **200 / 35,431 b** back — 12 b and 122 b away from the files the static build emitted,
   so nothing structural is missing from the render. **90** files in `scripts/` and `design/` read
   `dist/client` @measured 2026-11-29 by `grep -ln "dist/client" scripts/*.mjs design/*.mjs` (302 occurrences);
   **27** of them go through `design/emitted-routes.mjs`'s `emittedRoutes()` / `pageFile()`. One shared instrument
   renders each route after the build and writes the HTML to a snapshot directory **outside** `dist/client`, and
   `pageFile()` resolves a route to its snapshot when the build emitted no file. That is the whole audit story:
   a gate that reads five of six pages is a gate passing by not looking (**S128**, the `/404` finding), and a
   route that silently disappears from every probe is the same defect at a larger scale.
   *Why the snapshot cannot sit in `dist/client`*: `@astrojs/cloudflare`'s handler calls
   `matchStaticAsset(app.manifest, request.url, env)` **before** it renders, and returns the asset when the
   manifest lists the path (`node_modules/@astrojs/cloudflare/dist/fetch.js:61`,
   `dist/utils/cf-helpers.js:11-17`, @verified 2026-11-29 against the installed 14.x). A rendered copy written
   into `dist/client` would be served as a static asset — the photograph would come back, wearing a mask.

## What is lost, and what replaces it

| the thing | verdict |
|---|---|
| `/` and `/dates` served from the static asset binding | **lost.** Requests for those two routes now invoke the Worker. Workers Free is **100,000 requests/day** with **10 ms** CPU per invocation, and requests to static assets are "free and unlimited" @verified 2026-11-29 at `developers.cloudflare.com/workers/platform/limits` and `developers.cloudflare.com/workers/static-assets/billing-and-limitations` — the plan stays free (the operator's ceiling is $1/month, **D32**). What the two routes cost inside the 10 ms is **indicative, not the deployed figure**: `node .design/ssr-cpu.mjs` @measured 2026-11-30 (Linux native, Node 24.22.1, load **13.4 → 14.9/16cpu** at the run) reports a **process-CPU median of 6.6 ms** for a rendered `/` (min 3.9, max 67.3) and **6.1 ms** for a rendered `/dates` (min 4.4, max 12.1), against **0.4–0.5 ms** for the routes the build still emits as static assets. Six milliseconds sits **under** the 10 ms ceiling with **4 ms of margin** — thin enough that the number is stated as a native Node measurement, not as workerd's. The wall time on this rig (**5.1–6.6 s** median over 8 renders) is **not** a cost figure: a cold Node process in one shell is not a warm Worker, and the load at the time of the run was more than half the machine's. The Worker's CPU figure is `npm run probe:cpu`'s job (**D503**), and the figure for this Worker today is **0–1 ms** warm, **8 ms** cold @measured 2026-10-30 (`docs/howto/deploy-pipeline-workers-builds.md`). |
| `dist/client/dates/index.html` and `dist/client/index.html` | **replaced by** the render instrument's snapshots, resolved through `pageFile()`. Probes that build `<route>/index.html` themselves (the other **63** files) are audited in the same milestone and pointed at the resolver rather than left to report "no file". |
| the browser set's build-free `--no-build` path | **replaced by** the same snapshots: `design/dist-fresh.mjs`'s freshness rule (**D156**) still refuses an artifact that is not this tree's build; the snapshot is written by the same run that produced it. |
| the guarantee that a page's date claims are true whenever the file is fresh | **replaced by** request-time computation. `check:ics`'s stamp rule and the new `check:empty-window` gate are now answering different questions, and both stay red-capable. |
| a stale artifact's ability to be quietly wrong | **lost, and that is the point.** The state a visitor can reach after every date has finished is a written state with two control-weighted exits, not a list of dates nobody re-deployed. |

## What a session must not do

- **Do not re-prerender `/` or `/dates`.** A route whose window is computed at build time is a photograph of the
  calendar. If a route is moved back to the static path for a measured reason, that is a **new ADR superseding
  this one**, not a flag flip — and the reason has to name the request cost it saves and the honesty it gives up.
- **Do not put the rendered snapshot inside `dist/client`.** The adapter serves it before Astro renders
  (rule 3 above). A snapshot in the artifact directory is a second calendar the gates audit and the Worker never
  serves — the class **D245** names: parts of an artifact disagreeing while every reader of each part stays green.
- **Do not make the page's state depend on the artifact's age.** Age is a deploy question the delegate does not
  control (**D42**); a page that changes because it is old is a page whose content is decided by when somebody
  last ran `wrangler deploy`. Only "there is no date ahead" changes the page.
- **Do not add a fetcher.** A request-time window that reaches the network re-opens the second-writer problem
  **ADR-0010** closed, and puts a live third-party dependency into a gate set that a deploy must be able to run
  offline (**D73**).

## What would reopen this

`check:ics`'s stamp is the clock already running: `source.fetchedAt` is 2026-11-13, the rule fails above 21 days
(**D471**), so this file goes red on **2026-12-05** unless the publisher commits, and **D475**'s
`stalenessOkUntil` hatch fires the day before if no handoff lands. If the club decides request-time rendering is
not worth the Worker invocations, the reopening act is a measurement of the two, taken on the deployed Worker:
`npm run probe:cpu` on `/` and `/dates` against the 10 ms Free-plan ceiling, plus the request count the site
actually receives. If that number is small and the CPU stays under the ceiling — as the **0–1 ms** warm figure
for the current Worker suggests @measured 2026-10-30 — then the cost side of this decision is not the argument
against it, and the record stands.
