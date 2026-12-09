// axis-measure.js — the measure script `scripts/check-axis.mjs` (G5) injects into a BUILT page via
// design/grill/dist-measure.mjs. Round 9 (composition brief 2026-12-09, §7 G5): "per route, rendered
// blocks share <= 2 distinct inline-start edges and <= 2 distinct inline-end edges."
//
// A "block" here is `main`'s DIRECT CHILDREN that are visible with a real box. Direct children is
// the level the §3 grid composes — `main > *`, `main > .label`, `main > .in-margin`, `main > .bleed`
// are the selectors the rule is written against — and the level a reader sees as composition, so
// every visible child counts, wrapper divs included (a wrapper whose ink lives in its children is
// still a compositional unit; an earlier filter that required direct text measured `/` as ZERO
// blocks, because the hero's entire content hangs off one grid wrapper @measured 2026-12-09).
// `main` itself is NOT a block: it is the container the rule is written against, and counting the
// container added a second edge to every route before any content did (the box edge is where the
// PAGE ends, not where a block composes). Descendants are NOT measured either: their padding and
// measure caps are typography inside a block, not edges of the composition, and a gate that counted
// them measured every button's padding as a new axis (the first run reported 15 right edges on `/`,
// which is a count of padding, not of composition @measured 2026-12-09).
//
// Edges are viewport-relative and rounded to whole px; the gate clusters them with a tolerance (the
// sub-pixel seams of a grid column are one edge, not two). This script only REPORTS; the verdict
// (<= 2 distinct clusters per axis) lives in the gate so the selftest can plant against it without
// a browser.
(() => {
  const out = { done: false, errors: [], vw: innerWidth, blocks: 0, starts: [], ends: [], overflow: null };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  try {
    const main = document.querySelector('main');
    if (!main) { out.errors.push('no <main> landmark on the page'); return send(); }
    out.overflow = { scrollW: document.documentElement.scrollWidth, vw: innerWidth };
    const starts = [];
    const ends = [];
    let blocks = 0;
    for (const el of main.children) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'inline') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      blocks++;
      starts.push(Math.round(r.left));
      ends.push(Math.round(r.right));
    }
    out.blocks = blocks;
    out.starts = [...new Set(starts)].sort((a, b) => a - b);
    out.ends = [...new Set(ends)].sort((a, b) => a - b);
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
  send();
})();