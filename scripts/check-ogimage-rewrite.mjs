#!/usr/bin/env node
// check:ogimage-rewrite — the D672 seam survived the build, and it covers every prerendered route.
//
//   npm run check:ogimage-rewrite            the gate (in `verify`; needs dist/)
//   npm run check:ogimage-rewrite --selftest plant each defect class, require each to fail
//   npm run check:ogimage-rewrite --show     the seam's own readings, for a report
//
// Why (D672 pull, 2026-12-17; ADR-0014): the per-host og:image rewrite lives in a POST-BUILD seam
// (scripts/wrap-ogimage.mjs rewrites the adapter-generated dist/server/entry.mjs and sets
// assets.run_worker_first in the generated dist/server/wrangler.json). A seam has two ways to die:
// the adapter regenerates the entry and the wrapper step is skipped or its tail pattern moves, and a
// route is added prerendered while run_worker_first keeps the remembered list. Either death ships a
// card that names the build-time host on a host that is not it — D672's measured bite, the staging
// card pointing at a production image that 404s. This gate reads the two halves of the seam against
// the artifact: the wrapper present with the canonical host src/config.json asserts, and the worker-
// first list covering every prerendered route READ FROM THE BUILD MANIFEST (never a remembered list).
//
// What this gate does NOT own: the artifact's own hosts. `check:site-host` holds those (the built
// bytes must name the canonical host; the rewrite changes what a non-canonical host ASSERTS at serve
// time, not the bytes in dist/). One home per rule.

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { manifestPageRoutes } from '../design/emitted-routes.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const ENTRY = resolve(root, 'dist/server/entry.mjs');
const WRANGLER_JSON = resolve(root, 'dist/server/wrangler.json');
const CONFIG = resolve(root, 'src/config.json');
const MARKER = 'ogimage-serve-rewrite';

/** Read the seam's own readings off the artifact. Null when the artifact is not there to read. */
function readBase() {
  if (!existsSync(ENTRY) || !existsSync(WRANGLER_JSON) || !existsSync(CONFIG)) return null;
  const entry = readFileSync(ENTRY, 'utf8');
  let cfg; let config;
  try { cfg = JSON.parse(readFileSync(WRANGLER_JSON, 'utf8')); } catch { return null; }
  try { config = JSON.parse(readFileSync(CONFIG, 'utf8')); } catch { return null; }
  const canonical = String(config.seo?.canonical ?? '').replace(/\/$/, '');
  // An unparseable canonical is check:site-host's finding (it owns the config's host claim); here it just
  // means this gate cannot compare, so the drift check stands down and the rest still run.
  let canonicalHost = null;
  if (canonical) { try { canonicalHost = new URL(canonical).host; } catch { canonicalHost = null; } }
  const prerendered = manifestPageRoutes(ENTRY).filter((r) => r.prerender).map((r) => r.route);
  const stampedHost = (/const __OGIMAGE_CANONICAL_HOST = "([^"]+)"/.exec(entry) ?? [])[1] ?? null;
  return {
    wrapped: entry.includes(MARKER),
    stampedHost,
    canonicalHost,
    prerendered,
    runWorkerFirst: cfg.assets?.run_worker_first ?? null,
  };
}

// A pure verdict, so the selftest plants defects in the data rather than on disk (the repo's gate shape).
function verdict(base) {
  const fail = [];
  if (!base.wrapped) {
    fail.push(`dist/server/entry.mjs carries no "${MARKER}" seam - this artifact ships the build-time og:image on every host (D672's measured bite). The seam lands in the build chain (node scripts/wrap-ogimage.mjs, right after astro build); run npm run build, and if the build's tail pattern moved, move the seam with it.`);
  } else if (base.stampedHost === null) {
    fail.push(`the wrapper is present but carries no stamped canonical host - the seam cannot tell the canonical host from any other. Re-run npm run build so scripts/wrap-ogimage.mjs stamps it from src/config.json.`);
  } else if (base.canonicalHost && base.stampedHost !== base.canonicalHost) {
    fail.push(`the wrapper's canonical host (${base.stampedHost}) disagrees with src/config.json seo.canonical (${base.canonicalHost}) - the seam would pass through a host that is not the one the artifact asserts. Re-run npm run build so the stamp is taken from the current config.`);
  }
  if (base.runWorkerFirst) {
    const set = new Set(base.runWorkerFirst);
    for (const route of base.prerendered) {
      const bare = route.replace(/\/$/, '');
      if (!set.has(bare) || !set.has(`${bare}/`)) {
        fail.push(`run_worker_first does not cover prerendered route ${route} in both spellings (needs "${bare}" and "${bare}/") - that route is served asset-first, its card is never rewritten, and the list is stale against the build manifest that ${MARKER} reads. Update the seam and rebuild.`);
      }
    }
  } else {
    fail.push(`dist/server/wrangler.json has no assets.run_worker_first - the prerendered routes are asset-first by default and never reach the rewrite, so their cards keep the build-time host (developers.cloudflare.com/workers/static-assets/routing/worker-script, retrieved 2026-12-17). scripts/wrap-ogimage.mjs sets it from the build manifest; run npm run build.`);
  }
  return fail;
}

function runGate() {
  const base = readBase();
  if (base === null) {
    console.error('check:ogimage-rewrite: dist/server/entry.mjs, dist/server/wrangler.json or src/config.json missing - this gate reads the deploy artifact, so run `npm run build` first');
    return 1;
  }
  const fail = verdict(base);
  if (fail.length) {
    console.error(`check:ogimage-rewrite: ${fail.length} problem(s)`);
    for (const f of fail) console.error(`  - ${f}`);
    return 1;
  }
  console.log(`check:ogimage-rewrite: ok - seam present, canonical host ${base.stampedHost} agrees with config, run_worker_first covers ${base.prerendered.join(' ')} in both spellings.`);
  return 0;
}

// Each planting is a real mutation of the real artifact's readings, and the gate must NAME it.
const PLANTINGS = [
  ['the adapter regenerated the entry and the wrapper step never ran (seam lost)', (base) => ({ ...base, wrapped: false, stampedHost: null })],
  ['the wrapper is stamped with a canonical host that config has since retired (host drift)', (base) => ({ ...base, stampedHost: 'minneapolismathbookclub.example' })],
  ['run_worker_first is gone from the generated config (asset-first swallows the prerendered routes)', (base) => ({ ...base, runWorkerFirst: null })],
  ['a route was added prerendered and run_worker_first kept the remembered list (coverage stale)', (base) => {
    const kept = base.runWorkerFirst.filter((p) => p !== `${base.prerendered[0]}/`);
    return { ...base, runWorkerFirst: kept };
  }],
];

function runSelftest() {
  const base = readBase();
  if (base === null) {
    console.error('check:ogimage-rewrite:selftest: the artifact is missing - the selftest needs the real artifact as its control');
    return 1;
  }
  if (verdict(base).length) {
    console.error('check:ogimage-rewrite:selftest: the real artifact already fails the gate - fix it before trusting the selftest');
    return 1;
  }
  let caught = 0;
  for (const [label, mutate] of PLANTINGS) {
    const fail = verdict(mutate(base));
    if (fail.length) {
      caught++;
      console.log(`  caught: ${label} -> ${fail[0].slice(0, 120)}`);
    } else {
      console.error(`  NOT caught: ${label}`);
    }
  }
  if (caught !== PLANTINGS.length) {
    console.error(`check:ogimage-rewrite:selftest: ${caught}/${PLANTINGS.length} plantings caught - the gate is blind to ${PLANTINGS.length - caught} defect classes.`);
    return 1;
  }
  console.log(`check:ogimage-rewrite:selftest: ok - ${caught} plantings caught, control clean (the shipped seam: wrapper present, host stamped from config, every prerendered route covered in both spellings).`);
  return 0;
}

if (process.argv.includes('--selftest')) process.exit(runSelftest());
if (process.argv.includes('--show')) {
  const base = readBase();
  if (base === null) { console.error('check:ogimage-rewrite --show: no artifact to read'); process.exit(1); }
  console.log(JSON.stringify(base, null, 1));
  process.exit(0);
}
process.exit(runGate());