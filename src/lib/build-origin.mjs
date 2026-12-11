/**
 * The build's own origin, read by the emitters at build time: `src/layouts/Layout.astro`'s
 * `<meta name="build">` and `src/pages/events.ics.ts`'s `X-BUILD` (round-14 §1, 2026-12-11).
 *
 * Vite-only, like the rest of the prerender path — this module uses `import.meta.glob`, which plain
 * `node` cannot evaluate, so nothing under `scripts/` imports it; the gates read the stamps off the
 * built artifacts instead (scripts/check-build-origin.mjs). The glob keeps `astro dev` and any build
 * that ran without `scripts/build-origin.mjs --write` working: the glob matches nothing, the fallback
 * `{ sha: 'unbuilt' }` reaches the artifact, and `check:build-origin` fails it by name rather than a
 * build crash. One home for the stamp: `scripts/build-origin.mjs` computes it, `src/generated/`
 * (gitignored) carries it, and every emitter reads the same file.
 */
const mods = import.meta.glob('../generated/build-origin.json', { eager: true });
const mod = mods['../generated/build-origin.json'];

/** `{ sha, at, dirty }`; `sha` is `{HEAD}` or `{HEAD}-dirty` or `unbuilt`. */
export const buildOrigin = mod?.default ?? { sha: 'unbuilt', at: '', dirty: true };

/** The one string the artifacts carry: `{sha} {at}` (round-14 §1's `X-BUILD` / `meta[name=build]` shape). */
export const buildOriginLine = `${buildOrigin.sha} ${buildOrigin.at}`.trim();