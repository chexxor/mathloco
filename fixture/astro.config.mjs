// fixture/astro.config.mjs — the canary's home build (round 16, ruling 3c, S226/D655).
//
// WHY THIS EXISTS. The brief's rule 3 says the canary "must not be linked, must not enter the
// sitemap, and must 404 in production" — and check:fingerprint must still measure it. A page in
// src/pages does one and not the other: it ships (the Worker serves it) or it is not built (the
// gate has nothing to measure). So the canary lives HERE, outside src/pages (Astro routes only
// src/pages, so the site build never sees this file), and this config builds it static into
// gitignored scratch (.design/fixture-dist) for the gate alone. A path the build does not emit is
// a 404 (D117) — which is exactly what the brief asked for.
//
// The `@site` alias reaches the REAL src/ — Layout, components, styles, tokens, assets — so the
// canary renders the site's own shell. A fixture with its own copies of the chrome would measure
// a different page, and a gate that measures a different page is the registry-measurement class
// this round exists to end.
//
// Run by scripts/check-fingerprint.mjs (it builds the fixture before measuring /specimen);
// the fixture output is never deployed and never read by a copy-governance gate, because it is
// not in dist/client.
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import svelte from '@astrojs/svelte';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  srcDir: 'fixture',
  // Top-level, not under `build`: Astro's schema puts outDir at the config root
  // (node_modules/astro/dist/types/public/config.d.ts:456); nested there it is an unknown key,
  // ignored, and the build writes to the DEFAULT dist/ — which this config measured doing: it
  // cleaned the site's dist/ and dropped the fixture page in it (2026-12-12). Absolute, because
  // the gate runs this from the repo root and a base-relative outDir is a build that writes
  // somewhere else.
  outDir: fileURLToPath(new URL('../.design/fixture-dist', import.meta.url)),
  site: 'https://matheapolis.com',
  // Static: the canary is a page of primitives, not a Worker route. No adapter, no sitemap
  // integration, no redirects — the site build owns all of those.
  output: 'static',
  integrations: [svelte()],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        // '../src' is RELATIVE TO THIS FILE (fixture/astro.config.mjs): the repo's real src/, not
        // fixture/src — the first measurement of this config resolved '@site' to fixture/src and
        // the build failed on the first import (measured 2026-12-12, UNLOADABLE_DEPENDENCY).
        '@site': fileURLToPath(new URL('../src', import.meta.url)),
      },
    },
  },
});
