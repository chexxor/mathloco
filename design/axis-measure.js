// axis-measure.js — the measure script `scripts/check-axis.mjs` (G5) injects into a BUILT page via
// design/grill/dist-measure.mjs. Round 9 (composition brief 2026-12-09, §7 G5): "per route, rendered
// blocks share <= 2 distinct inline-start edges and <= 2 distinct inline-end edges."
//
// ROUND 15 (shell-grid brief): the measured ROOT moves from `main` to the shell. The round-9 root
// could not see the defect it was written for: the nav and the footer are not children of `main`
// (the shell renders <Navigation /> and then <slot />, each page renders <Footer /> inside it), so
// the two elements that disagreed most — nav at 112/1328 on a 1280 box, main at 138/1302 on 1164 —
// sat outside the only instrument that could see the disagreement, and every route measured
// internally consistent because the instrument's scope WAS the consistency. The gate was green for
// six rounds over a page with four left edges.
//
// The root is now the shell's three regions — `header`, `main`, `footer` — and a "block" is each
// region's DIRECT CHILDREN that are visible with a real box. That keeps the round-9 calibration
// (the level `main > *`, `main > .label`, `main > .in-margin`, `main > .bleed` are written against;
// wrappers count because a wrapper whose ink lives in its children is still a compositional unit;
// descendants are NOT measured, because their padding and measure caps are typography inside a
// block, not edges of the composition) and widens it exactly once, to the top and bottom of the
// page. The regions themselves are not blocks: they are the containers the rule is written against.
// The skip link is a child of `body`, not of a region, and is out of scope by construction.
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
    const regions = [document.querySelector('header'), document.querySelector('main'), document.querySelector('footer')];
    if (!regions.some(Boolean)) { out.errors.push('no shell regions on the page (header/main/footer)'); return send(); }
    out.overflow = { scrollW: document.documentElement.scrollWidth, vw: innerWidth };
    const starts = [];
    const ends = [];
    let blocks = 0;
    for (const region of regions) {
      if (!region) continue;
      for (const el of region.children) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'inline') continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        blocks++;
        starts.push(Math.round(r.left));
        ends.push(Math.round(r.right));
      }
    }
    out.blocks = blocks;
    out.starts = [...new Set(starts)].sort((a, b) => a - b);
    out.ends = [...new Set(ends)].sort((a, b) => a - b);
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
  send();
})();