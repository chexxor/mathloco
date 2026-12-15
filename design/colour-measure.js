// colour-measure.js — the measure script `scripts/check-colour-priority.mjs` (G3) injects into a BUILT
// page via design/grill/dist-measure.mjs. Round 9 (composition brief 2026-12-09, §5/§7 G3): "per 800px
// band: at most one element with an accent or accent-strong fill; zero elements with `--color-path-*`
// as `color` on text."
//
// WHAT THIS SCRIPT REPORTS, and what the verdict owns:
//   - `fills`: every element whose AT-REST background is opaque and matches the bytes of `--color-accent`
//     or `--color-accent-strong`, with the 800px band of the document it falls in (`Math.floor(top/800)`,
//     the brief's own band size). At rest only: a hover fill is a state a visitor drives, not a composition
//     the page ships, and the band's `[data-control="primary"]` fill is `--color-accent-on-ink` — a
//     different token §4 owns — so neither is counted here.
//   - `pathText`: every element whose computed `color` matches the bytes of ANY `--color-path-*` token
//     (base, `-on-ink` or `-tint`) and that paints text of its own. The tokens are read off the page's
//     own `:root`, so a token re-solved by a palette round is measured, never typed.
//
// The byte comparison is the one render-measure.js uses: paint the token spec into a 1x1 canvas and read
// the painted byte back, then compare against the element's computed style with a 3-per-channel tolerance
// (the computed rgb and the canvas conversion of the same oklch triple can differ by a rounding step, and
// a gate that fails on a rounding step is a gate nobody trusts). Firefox's canvas parses oklch() exactly
// as it parses the stylesheet's oklch(), so both sides of the comparison are the browser's own conversion.
//
// TWO INSTRUMENT FACTS, both measured 2026-12-09 (Linux native, Firefox, via dist-measure):
//   1. page-measure injects this script at parse time (readyState "loading"), so the work waits for the
//      window's load event; the first draft measured at parse time and read an empty :root on the runs
//      where the stylesheet had not parsed yet - a race, not a verdict.
//   2. a file:// page may NOT enumerate cssRules of its own stylesheet ("Not allowed to access
//      cross-origin stylesheet"), so the cssText scan below is a union member, not the only reader: the
//      path-token NAMES are the family this gate contracts on (the values stay live-read, never typed),
//      and getPropertyValue resolves them whether or not cssRules answers.
// Round 20 (work-order item 5) shrank the family: the join-path hues left the page palette, and the four
// names left are the logo's Byrne primaries on both grounds (D483, D546). The cssText scan below still
// reads EVERY --color-path-* the stylesheet declares, so a future path token is caught by the regex even
// before this list learns its name.
const PATH_TOKEN_NAMES = [
  '--color-path-calendar', '--color-path-mobilizon',
  '--color-path-calendar-on-ink', '--color-path-mobilizon-on-ink',
];
(() => {
  const out = { done: false, errors: [], vw: innerWidth, fills: [], pathText: [], tokens: 0 };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  const measure = () => {
  const c2d = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const paintBytes = (s) => {
    c2d.clearRect(0, 0, 1, 1);
    c2d.fillStyle = '#00e600';               // sentinel: an unparseable assignment leaves this in place
    c2d.fillStyle = s;
    if (String(c2d.fillStyle) === '#00e600') return null;
    c2d.fillRect(0, 0, 1, 1);
    const d = c2d.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  };
  const parseRgb = (s) => {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)?/.exec(s || '');
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const near = (a, b) => a && b && Math.abs(a[0] - b[0]) <= 3 && Math.abs(a[1] - b[1]) <= 3 && Math.abs(a[2] - b[2]) <= 3;
  try {
    const root = getComputedStyle(document.documentElement);
    // The accent family's two fills, and every path token, read off the page itself.
    const accentBytes = ['--color-accent', '--color-accent-strong'].map((n) => paintBytes(root.getPropertyValue(n).trim())).filter(Boolean);
    // The path tokens: the family names contracted above, resolved live off the page's own :root, unioned
    // with whatever the stylesheet's cssText exposes (cssRules answers on http, not on file://).
    const seen = new Set();
    const pathTokens = [];
    for (const name of PATH_TOKEN_NAMES) {
      const spec = root.getPropertyValue(name).trim();
      if (!spec) continue;
      seen.add(name);
      const bytes = paintBytes(spec);
      if (bytes) pathTokens.push([name, bytes]);
    }
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }   // a cross-origin sheet is not this page's palette
      for (const rule of rules) {
        const text = rule.cssText || '';
        for (const m of text.matchAll(/(--color-path-[a-z0-9-]+)\s*:\s*([^;}]+)/g)) {
          const name = m[1], spec = m[2].trim();
          if (seen.has(name) || !spec) continue;
          seen.add(name);
          const bytes = paintBytes(spec);
          if (bytes) pathTokens.push([name, bytes]);
        }
      }
    }
    out.tokens = pathTokens.length;
    const pathBytes = pathTokens.map(([, b]) => b);
    const all = document.querySelectorAll('body *');
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      // Fills: the accent family, at rest.
      const bg = parseRgb(cs.backgroundColor);
      if (bg && bg.a > 0.5 && accentBytes.some((b) => near([bg.r, bg.g, bg.b], b))) {
        out.fills.push({ band: Math.floor(r.top / 800), tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') || '').slice(0, 80), top: Math.round(r.top) });
      }
      // Path hue as text colour: the element's own words.
      const fg = parseRgb(cs.color);
      if (fg && fg.a > 0.5 && pathBytes.some((b) => near([fg.r, fg.g, fg.b], b))) {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) out.pathText.push({ tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') || '').slice(0, 80), text: text.slice(0, 60) });
      }
    }
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
    send();
  };
  if (document.readyState === 'complete') measure();
  else window.addEventListener('load', measure, { once: true });
})();
