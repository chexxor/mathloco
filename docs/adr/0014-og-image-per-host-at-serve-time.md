# 0014 — `og:image` names the request's host at serve time: a post-build seam wraps the generated entry, `run_worker_first` pulls the prerendered routes into code, and the gate holds the seam to the build manifest

**Status:** accepted, recorded **2026-12-17** (**D672 pull**, operator's word — the goal approved 2026-12-17 names
the pull and requires it recorded as a named ruling). **This record ships no page of its own.** It governs two
seams the build writes into the deploy artifact and one gate that holds them. It rests on **D672** (the park whose
trigger is "the first round that changes the share-card image, OR THE OPERATOR'S WORD" — this round is the word),
**D245** (a green gate set says nothing about what is deployed), **D241**/**`check:site-host`** (the artifact's own
self-asserted host stays canonical — this record does not move that invariant), **D42**/**D124** (every deploy is
the operator's; nothing here reaches a host until they ship it), **D603**/**ADR-0013** (the parity check runs after
the ship — and, measured below, needs no exception for this seam).

## Context — the bite, measured twice

One artifact serves every host (production apex, `staging.matheapolis.com`, per-version workers.dev previews), and
`src/layouts/Layout.astro:65` joins `seo.canonical + seo.image` at BUILD time, so every page on every host asserts
`og:image = https://matheapolis.com/matheapolis-social-share.jpg`. The measured bite (**D672**, 2026-12-15): the
staging card's image pointed at a production URL that 404s (`cf-cache HIT`, still 404 with a cache-buster) — the
card was broken on staging, not merely pointed at another host. Re-measured this round, Linux native, curl
(@2026-12-17): `https://staging.matheapolis.com/matheapolis-social-share.jpg` answers **HTTP 200, 28,155 bytes,
image/jpeg** — the file staging serves is there; what is missing is a page that names it. The production apex still
runs a different artifact (its homepage references `math-group-image.B4Qb5xXF_Z1goTHN.avif`, no build stamp, and
404s the current build's hero URL), so the apex half of the bite is the deploy the operator owns (**D42**/**D124**),
not something this record can fix.

A relative `og:image` is not available — scrapers silently drop it (ogp.me's type is "a valid URL having the http
or https scheme"; retrieved 2026-12-15, cited in **D672**) — and per-version preview URLs are not known before
deploy. The URL must therefore be rewritten at SERVE time. **D672** priced three options; (a) deploy-current cures
the bite without a rewrite but is the operator's act and leaves staging naming a host that is not it; (c) SSR-only
fixes two of six routes and was rejected as a new defect class. This record takes **(b)**, which the approved goal
names: the per-host rewrite, all routes.

## The decision

Three tracked edits carry it, and the seam is a POST-BUILD wrapper because there is no source file to edit: the
entry is adapter-generated (`main: "entry.mjs"` written by the build; `wrangler.toml` has no `main` and no `assets`
key — `docs/howto/deploy-and-secrets.md`, measured 2026-10-29), and **D672** priced the wrapper as "the only seam".

1. **`scripts/wrap-ogimage.mjs`**, run by `npm run build` right after `astro build`
   (`package.json:23`), rewrites the generated `dist/server/entry.mjs`: the default export becomes a wrapper around
   the generated handler, and every **HTML** response leaves with `og:image` naming the **request's** origin
   (scheme + host swapped; the path and query the artifact asserts kept), on every host **except** the canonical
   one, where the artifact ships unchanged. The canonical host is stamped from `src/config.json` `seo.canonical` at
   build time, so the seam cannot drift from the one home. The same step sets
   `assets.run_worker_first` in the generated `dist/server/wrangler.json` — the file `wrangler deploy` actually reads
   (`.wrangler/deploy/config.json` redirects to it) — to the **prerendered routes read from the build manifest**, in
   both slash spellings. Those routes are asset-first by default and would never reach the rewrite otherwise
   (developers.cloudflare.com/workers/static-assets/routing/worker-script, markdown twin, retrieved 2026-12-17 —
   the docs' own pattern for "transform assets before serving"; the same doc: with no asset match the platform
   invokes `fetch()` anyway, so unknown paths need no entry). The list is DERIVED every build, never accumulated,
   so a route added prerendered later is covered by the next build — and by the gate below on every artifact.
2. **`scripts/check-ogimage-rewrite.mjs`** + `:selftest`, in `verify` after `build`
   (`scripts/gate-run.mjs`): the wrapper present, its stamped host equal to what config asserts, and
   `run_worker_first` covering every prerendered route **read from the manifest, never a remembered list**. Four
   plantings + clean control, red-before/green-after proven on the real pre-seam artifact (@2026-12-17).
3. **The fence stays:** `check:site-host` still holds the artifact's own hosts. The rewrite changes what a
   non-canonical host ASSERTS at serve time, not the bytes in `dist/`; the two gates own different halves and
   neither duplicates the other (one home per rule).

## What was measured before the shape was chosen (2026-12-17, Linux native, workerd via `wrangler dev`, Node v24.22.1)

- **The rewrite works in the runtime that will run it.** Under `wrangler dev` against the wrapped artifact:
  `/chat` (prerendered, pulled in by `run_worker_first`), `/` and `/dates` (SSR) all answered with
  `og:image` rewritten to the request origin; the share image answered **HTTP 200, 28,155 bytes**; the stylesheet
  still answered 200 from assets. The canonical passthrough branch could not be driven by a Host header (the dev
  server presents the configured host, not the header) — the gate holds that branch's input instead (the stamped
  host must equal config's).
- **The serving-model change has no measurable local cost.** A/B under workerd, same `run_worker_first`, wrapped
  entry vs. the generated one: request-duration medians **6 ms both ways** (11 vs 15 requests, spans table; the
  spread 1–21 ms is cold-start, not the rewrite). The free plan's real instrument is per-request **CPU** on the
  real runtime — `probe:cpu`, which deploys and is the operator's (**D672** priced it this way; it stays the
  pre-deploy measurement for the four routes that now cost a Worker invocation per request).
- **`check:deploy-parity` needs no exception for this seam.** **D672** priced one; reading the gate @2026-12-17
  shows its rules never read the field the seam rewrites: `referencedAssets` matches only `/_astro/` URLs, and the
  ground-truth extraction (G1–G9) carries title/description/h1/dates/labels/identity — no `og:` field. The gate
  compares facts, assets and stamps, not whole-body bytes, so a per-host `og:image` on a non-canonical host is
  invisible to it by construction. The selftest's fixture models an unrewritten host and stays green.
- **Node has no HTMLRewriter**, and `scripts/render-snapshot.mjs` imports the entry under a `cloudflare:workers`
  stub — so the wrapper passes through there, named in the code. The snapshot renders the canonical URL, which is
  what the geometry and bytes gates should measure; the rewrite is proven in workerd, above.

## The cost, stated plainly

Pipeline surgery with no repo precedent: the seam edits a file the adapter regenerates, so an adapter update that
moves the default-export tail breaks the BUILD loudly (`wrap-ogimage` exits 1 and names the tail) rather than
shipping a host-hardcoded card — which is the honest way to pay that cost. And the four prerendered routes stop
being asset-first: every request to them costs a Worker invocation (local wall-time median above; real-runtime CPU
is `probe:cpu`, the operator's). What this does NOT decide: the merge, the push and the deploy (**D42**/**D124**);
whether production deploys current (that cures the apex half of the bite independently, **D672**'s option (a)); and
the Discord card's appearance — a card renders from the DEPLOYED page, so the staging card shows the rewritten
image only once this branch ships to a host.

## Undoing it

One line in `package.json` (`node scripts/wrap-ogimage.mjs &&` out of the build chain), the two steps out of
`scripts/gate-run.mjs`, and `scripts/check-ogimage-rewrite.mjs` + `scripts/wrap-ogimage.mjs` deleted — the artifact
returns to the build-time host on every host, the state **D672** parked until this round. Superseding the ruling
itself takes a new `D###` (ids are append-only).