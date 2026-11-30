// cf-workers-shim.mjs — a module resolver stub for `cloudflare:workers`.
//
// Why (ADR-0012, D512): `scripts/render-snapshot.mjs` renders the built `dist/server/entry.mjs` in Node so
// the gates can audit a route the build no longer emits. Astro's Cloudflare entry imports `cloudflare:workers`
// — a specifier only workerd defines — so a plain `node` process cannot resolve it. The stub exports an empty
// `env` and no `cache`; nothing on `/`, `/dates`, `/chat`, `/join`, `/past` or `/404` reads a binding through
// that specifier (the D1 and KV bindings reach the handler through the `env` argument, which the instrument
// passes itself). Registered with `node:module`'s `register()` by render-snapshot.mjs, so it changes nothing
// for any other script in the repo.
export function resolve(specifier, context, nextResolve) {
  if (specifier === 'cloudflare:workers') {
    return { url: 'data:text/javascript,export const env = {}; export const cache = undefined;', shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
