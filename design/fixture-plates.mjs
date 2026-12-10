#!/usr/bin/env node
// fixture-plates.mjs — the fixture's plate rewrite, one home for two shooters (composition-shot, render-shots).
// Round 10 §5: render-shots needed the same decode composition-shot built; one home per rule, so the
// function moved here and composition-shot imports it. Behaviour is byte-identical to the version that
// lived in design/composition-shot.mjs (the comment below came with it, 2026-12-10).
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';


/** Point the fixture's plates at a file that exists.
 *
 * A built page serves every photograph through Astro's image endpoint: `src="/_image?href=%2F_astro%2Fhero
 * .DkNL5zLX.png&amp;w=688&amp;h=1005&amp;f=webp"`. On `file://` that is a path to a file called `_image?href=…`,
 * which does not exist, so every plate reports `naturalWidth 0` and a "screenshot of the home page" is a
 * screenshot of three reserved boxes wearing alt text (@measured 2026-12-08 at `/`: 3 images, all
 * `complete: true`, all `naturalWidth: 0`, sizes 358x523 / 358x180 / 310x75 from the width/height attributes).
 * The boxes are honest - `check:card-size` and `design/plate-ratio.mjs` read the same reserved geometry - but a
 * COMPOSITION read is a picture, and a picture of nothing is not one. So the fixture's copies get the asset the
 * endpoint wraps (the same decode `design/plate-ratio.mjs:82` does), which is the un-optimised source rather
 * than the webp variant a visitor gets: same intrinsic ratio, same slot, fewer bytes. Only the fixture is
 * touched; `dist/client` is left byte-for-byte what would ship. */
export function materializePlates(dir) {
  const pages = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
  let rewrote = 0;
  const missing = [];
  for (const p of pages) {
    const file = resolve(dir, p);
    const html = readFileSync(file, 'utf8');
    const out = html
      // The whole attribute is matched, ampersands included: `&amp;w=688&amp;h=1005&amp;f=webp` is part of the
      // src a browser will ask for, and a replacement that leaves the query on the end of the asset path asks
      // for a file called `hero.png&w=688` - which is the same broken plate with a shorter name (@caught
      // 2026-12-08: the first version of this function reported "4 plate URLs rewritten" while every plate on
      // `/` still painted 0 pixels).
      .replace(/src="\/_image\?href=([^"]*)"/g, (_m, rest) => {
        const href = rest.split('&')[0];
        let src = null;
        try { src = decodeURIComponent(href); } catch { return _m; }
        if (!src.startsWith('/')) return _m;
        if (!existsSync(resolve(dir, src.slice(1)))) { missing.push(src); return _m; }
        rewrote++;
        return `src="${src}"`;
      })
      // A srcset pointing at the endpoint wins over src, so it has to go too: the asset, one candidate.
      .replace(/srcset="[^"]*\/_image\?href=([^&"]+)[^"]*"/g, (_m, href) => {
        let src = null;
        try { src = decodeURIComponent(href); } catch { return _m; }
        return src.startsWith('/') ? `srcset="${src}"` : _m;
      });
    if (out !== html) writeFileSync(file, out);
  }
  return { pages: pages.length, rewrote, missing };
}
