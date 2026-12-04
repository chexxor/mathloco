// measure.js — the browser half of design/ms45-variations.mjs.
//
// It is injected into a copy of the built page by design/grill/dist-measure.mjs, exactly like
// design/grill/nav-lockup.js is injected by design/nav-lockup.mjs. It reads four numbers, and each one is
// the number a shipped gate measures:
//   pageHeight       - the document height check:space and the fold probes work on
//   footer           - the closing band's box (family B lands inside it)
//   nav              - the row's available width and the width its anchors need, the same arithmetic
//                      `check:render`'s nav-fit rule fails on (D100: the row is flex-nowrap, so a label is
//                      millimetres rather than decoration)
//   variant          - the box the planted block actually occupies, plus the first date row's box on
//                      /dates (family D lands inside a row)
// It writes nothing to disk: every mutation it needs was written into the copy before the page loaded.
//
// SETTLE BEFORE READING (D117's lesson, applied here). The first version of this script measured at script-eval
// time, with PT Serif still "loading": @measured 2026-12-03 that priced the shipped nav row at 273px of the
// 276px box at 320 while `check:render` - which waits for the faces - prices the same row at 266, and put the
// control page height at 5,193px against the 4,971px the same page measures once the serif lands (Node 24.22.1,
// Firefox, Linux native). A specimen that quotes a nav number 7px worse than the gate's refuses a label the
// gate accepts, and every delta in the report is then a difference between two layouts, neither of which is the
// one the visitor gets. So the payload is built after the faces and the images settle, exactly as
// design/grill/render-measure.js does.
(() => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), top: +(r.top + scrollY).toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1) };
  };

  const navRow = () => {
    const navEl = document.querySelector('nav');
    if (!navEl) return null;
    // EXACTLY design/grill/render-measure.js's D100 arithmetic, because this number is quoted beside
    // "check:render's nav-fit rule" and must be the number that gate computes: each anchor's own
    // scrollWidth (immune to flex shrink) plus the row's column-gap, against the flex row's content box.
    // Counting the row's *children* instead of its anchors would read the wrapper div the identity anchor
    // sits in, and measuring before the faces settle prices the shipped row 7 px higher @measured 2026-12-03
    // (273 vs 266 at 320): a specimen that priced the nav worse than the gate does would refuse a label the
    // gate accepts.
    const row = [navEl, ...navEl.querySelectorAll('div')]
      .find((d) => getComputedStyle(d).display === 'flex');
    if (!row) return null;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const leaves = [...navEl.querySelectorAll('a')];
    const needed = leaves.reduce((a, l) => a + l.scrollWidth, 0) + gap * Math.max(0, leaves.length - 1);
    // The row's own box travels with the arithmetic so the specimen can photograph the row whose width it
    // is quoting rather than guess where it is.
    const r = row.getBoundingClientRect();
    return { available: row.clientWidth, needed: +needed.toFixed(1), items: leaves.length, gap,
      over: +(needed - row.clientWidth).toFixed(1),
      top: +r.top.toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1) };
  };

  // Faces first, then the lazy images: an <img> below the viewport decodes after first paint and the document
  // gets taller, so a page measured before it decodes is a shorter page than the one photographed.
  const wantFaces = ['400 16px "PT Serif"', '700 16px "PT Serif"', '600 16px "Public Sans Variable"'];
  const decodeImages = () => {
    for (const im of document.images) { try { if (im.loading === 'lazy') im.loading = 'eager'; } catch {} }
    return Promise.all([...document.images].map((im) =>
      (im.decode ? im.decode() : Promise.resolve()).then(() => {}, () => {})));
  };
  const settle = () => (document.fonts && document.fonts.load
    ? Promise.all(wantFaces.map((f) => document.fonts.load(f).then(() => {}, () => {})))
        .then(() => document.fonts.ready).then(() => {}, () => {})
    : Promise.resolve()).then(decodeImages, decodeImages);

  // The link ceiling (R1(a), 2026-11-16: no page may paint more than 6 absolute URLs outside the exit
  // band) is counted by design/link-ceiling.mjs on the same unit - anchors, not distinct destinations,
  // and the band excluded because every page already pays for it (D307). Reading it here keeps the
  // specimen's ceiling number and the shipped site's ceiling number on one definition.
  const read = () => ({
    vw: innerWidth, vh: innerHeight,
    pageHeight: document.body.scrollHeight,
    footer: box(document.querySelector('footer')),
    nav: navRow(),
    variant: box(document.querySelector('[data-ms45-variant]')),
    firstRow: box(document.querySelector('[data-surface="row"], [data-surface="past-row"]')),
    rowCount: [...document.querySelectorAll('[data-surface="row"], [data-surface="past-row"]')].length,
    anchors: [...document.querySelectorAll('a[href^="http"]')].length,
    outsideBand: [...document.querySelectorAll('a[href^="http"]')].filter((a) => !a.closest('footer')).length,
    faces: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`),
    done: true,
  });

  const post = (p) => fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(p) }).catch(() => {});
  // A probe that posts nothing is indistinguishable from a page that never loaded, so the failure is
  // reported rather than swallowed: the harness's own message in that case is "the page never posted",
  // which sends the next session looking at firefox instead of at this script.
  Promise.race([settle(), new Promise((r) => setTimeout(r, 8000))])
    .then(() => post(read()))
    .catch((err) => post({ error: String(err && err.message ? err.message : err), faces: [...document.fonts].map((f) => `${f.family} ${f.status}`), done: true }));
})();
