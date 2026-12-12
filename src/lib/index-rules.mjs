/**
 * Which built routes a crawler must not index, and the one home that says so.
 *
 * Why a module (the same split `event-window.mjs` and `ics-data.mjs` make, D238): the fact is asserted
 * twice in the artifact, by two different machines. A page says it with the `<meta name="robots">` its
 * layout prints, and the sitemap integration says the opposite with a `<loc>` entry — and a route that
 * is forbidden to a crawler while a crawler's own index file lists it is a page a search engine is told
 * both, which is the class D245 names (an artifact whose parts disagree while every gate stays green).
 * So both readers open this list rather than each keeping a copy.
 *
 * What owns each row:
 *
 * **`/past`** — D404 (round-6 communication review, `/dates`/Remove): the letter's own words, "Unlink
 * until there are three completed meetings; `noindex` the route meanwhile." The route stays *built*
 * (D117: a path the build does not emit is a 404, and the band, the sitemap and the dead-path rule all
 * read the built routes); only the crawler is told not to file an empty shelf.
 *
 * **The trigger that un-parks it:** the day `pastWindow` in `src/lib/event-window.mjs` shows three
 * completed meetings, this row goes and the page's meta tag goes with it, in the same commit. Nothing
 * here computes that count: the rows come from `data/events.json`, which this JSON-free module has no
 * reason to open, and a list a session edits on a stated trigger is cheaper than a rule that decides
 * indexability from a snapshot the sitemap cannot see.
 *
 * **`/specimen`** — round 16 §5 (one-origin brief 2026-12-11): the fingerprint canary, which LEFT
 * this list under ruling 3c (S226/D655, 2026-12-12). The brief's rule 3 wanted the canary "not linked,
 * not in the sitemap, and 404 in production"; while it was a built page it could satisfy the first two
 * but not the last (the Worker served the static file — D651 flagged that half as unsatisfied). It now
 * lives at `fixture/pages/specimen.astro`, outside `src/pages`, built only by `check:fingerprint`'s
 * fixture build into gitignored scratch — a path the build does not emit is a 404 (D117), which is the
 * clause this list existed to work around. The route keeps its name without the brief's underscore
 * (Astro does not route underscore-prefixed pages — measured 2026-12-11, D651); the fixture page is
 * where a new component is added first and fails the gate before it ships.
 */
export const NOINDEX_ROUTES = ['/past'];

/** Whether a built route must carry the `noindex` meta tag — the reader `src/pages/past.astro` and the
 *  sitemap filter in `astro.config.mjs` both call this, so the two cannot be edited apart. */
export const forbidsIndexing = (route) => NOINDEX_ROUTES.includes(route);
