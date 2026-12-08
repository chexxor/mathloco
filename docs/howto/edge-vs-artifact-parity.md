# Edge vs. artifact parity: what a visitor is served is not what this tree builds

**Symptom.** `npm run verify` is green — every one of its steps reads `dist/` — and yet the page a visitor
reaches shows an old hero, an old nav date, a title naming a meeting that is no longer the next one, or a 404
where this tree has a page. This is the **D245** class: production ran a 2026-10-31 artifact for a week while
22 gates stayed green.

**The headline, measured before anything else: it is not the cache.** For every route on every host this repo
serves, the plain URL and the same URL with a cache-busting query (`?parity=<sha>`) return **byte-identical**
bodies — `staging.matheapolis.com/` 37,131 b vs 37,131 b, `matheapolis.com/` 12,761 b vs 12,761 b — and no
`age` header is emitted anywhere @measured 2026-12-08T08:05Z by `node scripts/check-deploy-parity.mjs`
(`.design/tmp-parity-run-config.txt`, `.design/tmp-parity-run-staging.txt`; Linux native, Node v24.22.1). So the
"stale on the plain URL, fresh on a cache-busted URL" signature this runbook used to describe **does not occur
here**, and a cache-key change or a purge cannot fix what this section measures. What does occur is that **the
host is running a build this tree did not deploy**, which a content-hashed asset name proves in one request.

## 1. The host map, measured 2026-12-08

`node .design/tmp-hostmap.mjs` @measured 2026-12-08T08:10Z (Linux native, Node v24.22.1) GETs seven routes on
each hostname and reads the `<title>`, the stylesheet the served page links, and whether that stylesheet is one
**this build writes** (`dist/client/_astro/Footer.DIn0B2vV.css`). A content-hashed asset name belongs to exactly
one build, so it is the fingerprint that answers "is *this* build deployed" without reading a word of prose.

| Hostname | Answers | Build it serves | How to tell |
|---|---|---|---|
| `matheapolis.com` | `/` 200 · `/chat/` 200 · `/404` 200 · **`/dates`, `/join`, `/past`, `/events.ics` 404** | the **production Worker**, last deployed **2026-10-31T00:30:14Z**, version `0633ca4b-f44a-45f1-8b8a-a810fd0cdb1b` (`npx wrangler deployments list` @measured 2026-12-08T07:20Z) | title `Math Enthusiasts Meetup`; links `/_astro/Layout.b_fGKICv.css` — a name no build of this tree writes; the 404 body is one shared 3,729 b page |
| `minneapolis-math-book-club.chexxor.workers.dev` | identical to the apex, byte for byte | **the same production Worker** | same title, same `Layout.b_fGKICv.css` |
| `staging.matheapolis.com` | 200 on all seven | a **Worker Preview named `staging`** (D244: preview hostnames under a Custom-Domain apex are provisioned automatically), last re-published by hand | links `/_astro/Footer.CsalHnOR.css` — also not this build |
| `staging-minneapolis-math-book-club.chexxor.workers.dev` | 200 on all seven, `x-robots-tag: noindex` | **the same preview** as the row above | same `Footer.CsalHnOR.css`; the `noindex` is the `workers.dev` twin's tell |
| `74043aa4.matheapolis.com` | 200 on all seven | **an older preview deployment** still answering (the per-deployment URL `wrangler preview` printed on 2026-11-17, **D428**) | links `/_astro/Footer.nqxpb8zb.css` — a third build, older again |
| `www.matheapolis.com`, `nonsense.matheapolis.com` | 404 on everything, `x-preview-user-error: true` | nothing attached (**D244**: the zone resolves every name to one proxied pair; a trigger, not DNS) | `x-preview-user-error: true` is the header that names the preview path's "nothing here" |

Three facts a reader should take from that table:

1. **Production has never carried this tree.** `wrangler deploy` has not run since 2026-10-31, so the apex 404s
   `/dates`, `/join`, `/past` **and `/events.ics`** — a calendar subscriber has no live feed today. That is an
   operator action (D42, D124), not a delegate one.
2. **The review edge is a Preview, and a Preview is not refreshed by a deploy.** `wrangler deploy` changes the
   production Worker; `staging.matheapolis.com` only changes when `npm run preview:deploy` (a
   `wrangler preview --name staging`) runs. A `staging` that is three days behind is a preview that was not
   re-published, and no amount of purging moves it.
3. **An old Preview URL keeps answering for weeks.** `74043aa4.matheapolis.com` served a 2026-11-17 build in
   December. A unique deployment URL is a durable citation, and it is not the current review edge — cite the
   *named* preview host, or re-run the probe, before saying "staging shows X".

## 2. What a cache-bust proves here, and what it does not

`check:deploy-parity` fetches each route twice, plain and `?parity=<sha>`. On every host today the two bodies
are identical, which is the *negative* result the rule exists to catch in the other direction: if a route ever
answers fresh on the busted URL and stale on the plain one, `bust-disagrees` names it in one run. It has not
fired once @measured 2026-12-08, and the header shape says why the cache is not the mechanism: HTML carries
`cache-control: public, max-age=0, must-revalidate` (the edge revalidates), `/_astro/*` carries
`public, max-age=31536000, immutable` (a hashed name can never be stale), and the revalidation target is a
Worker that is itself an old build. **A cached copy of a stale origin looks exactly like a stale origin.**

The corollary for anyone designing a fix: `GET /` on the Worker-rendered routes (`/`, `/dates`) emits **no
`cache-control` at all** from this repo's side — nothing in `src/`, `astro.config.mjs` or `wrangler.toml` sets a
cache policy (grep for `cacheControl`/`no-store` in those files returns nothing @measured 2026-12-08). Any claim
that "the Worker already sets `no-store`" is not true of this tree.

### The headers every apex route is actually served with

A read-only live run of this gate over the hosts `wrangler.toml` declares @measured 2026-12-08T17:13Z by
`node scripts/check-deploy-parity.mjs` (full output `.ai-work/ms81-copy/parity-live.txt`), identical on
`minneapolismathbookclub.com` and `matheapolis.com`:

| what | value |
|---|---|
| `cache-control` | `public, max-age=0, must-revalidate` on **every** route, 200s and 404s alike |
| `age` | **no age header** on any route |
| `cf-cache-status` | `HIT` on every route except the one redirect hop — `/chat` on `minneapolismathbookclub.com` answered `307 -> /chat/` with `MISS` |
| the four 404s per apex | `/dates`, `/join`, `/past`, `/events.ics` — each 404, each a `HIT`, each the **same 3,729 b** body |

`dist/client/_headers` from the same tree holds exactly one rule: `/_astro/*` with
`Cache-Control: public, max-age=31536000, immutable` @measured 2026-12-08. Hold the two rows together before
changing any cache setting: **the `max-age=0` on the HTML is the platform's, not this tree's** — there is no HTML
cache policy in this repo to edit, so adding one is a new surface, not a config change.

**What the platform documents** (markdown twins, 2026-12-08): `fundamentals/cache/configuration/` — the cache
*"does not use the file extension of a resource to determine whether or not it should be cached"*, it *will not*
cache a response carrying `private`, `no-store`, `no-cache` or **`max-age=0`**, and *will* cache `public` with
`max-age` > 0; its default Edge TTLs include **404/410 at 3 minutes** (200/206/301 at 120 minutes, 302/303 at 20,
405 at 15). `cache/reference/default-cache-behavior/` — **Origin Cache Control** is **on by default** for Free,
Pro and Business, and those default TTLs apply at the CDN cache even where a Cache Rule applies.
`cache/how-to/cache-rules/` — Cache Rules are **free-plan with a 10-rule limit** and need proxied DNS records.

**The mechanism is not settled here, and that is deliberate.** A `HIT` on a body the documentation says the cache
does not hold (`max-age=0`, no extension rule) is not explained by what was read, so this runbook names the two
candidates — the Workers/static-assets layer in front of the rendered HTML, or the CDN layer applying a default TTL
without consulting the origin policy — and chooses neither. Which one it is decides what a purge would have to
target, and a guess sends a future session to the wrong layer. The gate's claim does not depend on the answer: it
compares bytes, and these bytes disagree. The `Cache-Control`-on-HTML fix this table prices is measured, priced and
declined for now in **D609**; **S208**/**D603** is the ruling.

## 3. The stamp is not a deploy stamp, and that is how staleness stayed invisible

`src/components/Footer.astro:13` computes `const buildDate = new Date()`. So `data-generated-on` means:

- on the **prerendered** routes (`/chat`, `/join`, `/past`, `/404`) — the day that file was **built**;
- on the **Worker-rendered** routes (`/`, `/dates`) — the day the **request was answered**.

Measured on one host in one run: `/` printed `data-generated-on="2026-12-08"` while `/404` printed
`2026-12-05` @measured 2026-12-08T07:57Z by `node scripts/check-deploy-parity.mjs --host staging.matheapolis.com`.
A reader of the footer cannot tell a fresh deploy from a three-day-old one, and the freshest-looking half of the
page is the half that proves nothing. Two consequences:

- The gate compares the stamp with the artifact **only on prerendered routes** (`facts-disagree`, G6) and
  otherwise requires the served stamp to be **no older than the deploy day** (`stamp-stale`). A literal
  "stamp must equal the build date" rule is red on a host that is serving correctly.
- If you want parity readable without a gate, the fix is a **build handle** (a `data-build="<sha>"` on the
  page, or the prerendered stamp printed on every route including rendered ones), not a cache rule. That option
  is **S208** / **D603**.

## 4. A feed is data, not a build

`dist/client/events.ics` and `https://staging.matheapolis.com/events.ics` are **byte-identical** @measured
2026-12-08T08:00Z by `cmp` — on a host that is *not* serving this build (§1). Every `DTSTAMP` in that file is the
publisher's own `20261113T170533Z`, not a generation time. So feed parity and page parity are independent
verdicts: a stale deploy can serve a perfect feed, and the apex can 404 the feed while its pages answer 200.
`feed-disagrees` and `bundle-disagrees` never imply each other.

## 5. Run this when the symptom appears

```bash
npm run build                                   # the artifact the gate compares against
node scripts/check-deploy-parity.mjs                       # hosts read from wrangler.toml's Custom Domains
node scripts/check-deploy-parity.mjs --host staging.matheapolis.com
node scripts/check-deploy-parity.mjs --preview .design/preview-deploy.json   # after npm run preview:deploy
node .design/tmp-hostmap.mjs                              # which hostname answers, and which build
npm run probe:live                                        # scripts/live-probe.mjs, the apex read
```

The gate prints, per route: status, bytes, whether the cache-bust returned the same bytes, the redirect hop
(`307 -> /chat/` — a prerendered route's canonical answer is a redirect, so judge the bytes a browser lands on),
`cf-cache-status`, `age` (`no age header` where none is emitted) and `cache-control`. Then it prints one line per
finding, each naming one rule:

| Rule | What it means | Fired today? |
|---|---|---|
| `route-not-served` | the edge 404s a route the build emits — a deploy that did not take | **yes**, 4 routes on both apexes |
| `bundle-disagrees` | a served page links a content-hashed asset this build does not write — the edge runs a different build | **yes**, every route on every host |
| `facts-disagree` | the served page's G1–G9 handles differ from the artifact's (nav date, hero label, `<time>`s, venue, rows, stamps on prerendered routes, exits, census, identity) | **yes**, the old nav date and stamps |
| `stamp-stale` | a rendered page's `data-generated-on` is older than the deploy day | not on these runs |
| `asset-not-served` | an asset this build writes answers 404 | not on these runs |
| `bust-disagrees` | plain and cache-busted bodies differ — *that* is an edge-cache defect | **no**, and that negative is the finding |
| `feed-disagrees` | the served `/events.ics` is not the file this build wrote | no — byte-identical on staging, 404 (→ `route-not-served`) at the apex |

**A 404 at the edge is a cached object for 3 minutes.** A 404 carries a 3-minute default Edge TTL, and the four
broken apex routes in §1 are already `HIT`s of one shared 3,729-byte body @measured 2026-12-08 by
`node scripts/check-deploy-parity.mjs`. A purge does not clear one any faster, and a fix deployed while a visitor
is inside that window stays invisible to them. Wait 3 minutes before reading an edge 404 as "the deploy did not
take" — or use `bundle-disagrees`, which names a stale build in a single request without waiting (**D609**).

Exit codes: `0` parity, `1` disagreement. `--selftest` runs plantings plus controls —
`node scripts/check-deploy-parity.mjs --selftest` **@measured 2026-12-08: 19 cases, 0 wrong** offline,
**20 cases, 0 wrong** with the live control — including the measured apex shape planted whole, a foreign asset
name, the feed 404, and a row heading 3,904 characters inside its own card.

**What has never been shown, stated plainly.** Every live run of this gate has gone **red**, which proves it
*detects*; no run has yet come back **0**, because no host in this estate has ever carried a build of this tree
(§1). A green end-to-end run is therefore an un-demonstrated path, not a passing one, and the trigger that closes
it is the operator's next `npm run preview:deploy` or `npm run deploy` — the gate runs *after* `wrangler` in both,
so that one command settles it (**D42**/**D124**, **D609**). Until then, read `20 cases, 0 wrong` as the gate's
ability to go red on planted defects, and the live exit `1` as the finding about the hosts, and do not quote
either as parity.

**Why the gate is not in `verify`** (**D269**): `verify` runs offline, on a fresh clone, with no credentials and
no deploy; this gate needs an edge that has already been shipped to. It is not a rig-config check either, so it
does not ride in `verify:rig` (**S028**, **D291**). It is wired **after** the deploy instead:

```
"deploy":        npm run verify && wrangler deploy && npm run check:deploy-parity
"preview:deploy": npm run verify && wrangler preview --json > .design/preview-deploy.json && node scripts/check-deploy-parity.mjs --preview .design/preview-deploy.json
```

so a ship that leaves the edge disagreeing with the artifact it just published **fails the release step** rather
than shipping quietly. `verify` still runs first in both, so nothing red reaches the edge.

## 6. A hostname that answers nothing

The severe variant: `curl` fails with `Could not resolve host` and the DoH lookup returns `status: 3`
(NXDOMAIN) with the **registrar's** SOA authority — the signature of a zone whose nameservers are not delegated
to Cloudflare. **This repo's own hostnames do not have it** — `matheapolis.com`, `www.matheapolis.com` and
`staging.matheapolis.com` all resolve and answer (§1) @measured 2026-12-08 by `node .design/tmp-hostmap.mjs`, and
`dig @1.1.1.1` on the apexes returns their addresses.

What *does* show NXDOMAIN with the registrar's SOA (`ns-tld1.charlestonroadregistry.com`) are
`mathloco.app` and `mathloco.dev` @measured 2026-12-08T07:30Z by `dig … @1.1.1.1` — and **neither name appears in
any tracked file of this repo** (`grep -rln 'mathloco\.app\|mathloco\.dev'` over `git ls-files` hits nothing;
`grep` over the working tree hits only this runbook, which is where the claim came from). They are therefore not
this site's hosts, and nothing measured here is a DNS incident on this site. If the operator owns those names,
the question is which deployment they were ever pointed at; the answer is not in this tree, and no gate here can
see them. `check:deploy-parity` refuses such a host rather than guessing: it reports the unreachable host and
exits 1, because a gate that cannot name the edge it checked is checking nothing.

Do not attempt DNS or zone changes from this repo. Records, Custom Domains, zone rules and cache purges are
operator infrastructure (AGENTS non-negotiables; the same class as push/deploy, **D42**/**D124**).

## 7. See also

- `docs/howto/deploy-pipeline-workers-builds.md` — the live deploy path, rollback by Worker version, and
  `npm run probe:live` (`scripts/live-probe.mjs`).
- `docs/howto/staging-branch-preview.md` — what the `staging` Preview is, what it may and may not touch (**D124**).
- `docs/howto/domain-cutover-matheapolis.md` §4a — the measured host table behind §1's DNS half (**D244**).
- `docs/howto/event-feed-churn.md` — the feed's own defects, including the two `STATUS:CANCELLED` UIDs.
- `scripts/check-deploy-parity.mjs` — the gate, with the measured mechanism written in its header.
