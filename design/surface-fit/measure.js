// measure.js — the browser half of design/surface-fit.mjs.
//
// Three numbers, each one a number a shipped gate already uses: the document height (the unit check:space,
// check:card-size and the fold probes work in), the closing band's box (the surface every page already pays
// for), and the nav row's needed-vs-available width (check:render's nav-fit arithmetic, D100). Faces and
// images settle before anything is read, the same rule design/ms45-variations/measure.js follows: measured
// before PT Serif lands, the shipped nav row priced 273 px instead of the gate's 266 @measured 2026-12-03.
(() => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), top: +(r.top + scrollY).toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1) };
  };
  const navRow = () => {
    const navEl = document.querySelector('nav');
    if (!navEl) return null;
    const row = [navEl, ...navEl.querySelectorAll('div')].find((d) => getComputedStyle(d).display === 'flex');
    if (!row) return null;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const leaves = [...navEl.querySelectorAll('a')];
    const needed = leaves.reduce((a, l) => a + l.scrollWidth, 0) + gap * Math.max(0, leaves.length - 1);
    return { available: row.clientWidth, needed: +needed.toFixed(1), items: leaves.length,
      over: +(needed - row.clientWidth).toFixed(1) };
  };
  const wantFaces = ['400 16px "PT Serif"', '700 16px "PT Serif"', '600 16px "Public Sans Variable"'];
  const settle = () => (document.fonts && document.fonts.load
    ? Promise.all(wantFaces.map((f) => document.fonts.load(f).then(() => {}, () => {}))).then(() => document.fonts.ready, () => {})
    : Promise.resolve())
    .then(() => Promise.all([...document.images].map((im) => (im.decode ? im.decode() : Promise.resolve()).then(() => {}, () => {}))))
    .catch(() => {});
  const read = () => ({
    vw: innerWidth, vh: innerHeight,
    pageHeight: document.body.scrollHeight,
    footer: box(document.querySelector('footer')),
    band: box(document.querySelector('[data-cta-block]')),
    nav: navRow(),
    headings: [...document.querySelectorAll('h1,h2,h3')].length,
    anchors: [...document.querySelectorAll('a[href^="http"]')].length,
    outsideBand: [...document.querySelectorAll('a[href^="http"]')].filter((a) => !a.closest('footer')).length,
    done: true,
  });
  const post = (p) => fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(p) }).catch(() => {});
  Promise.race([settle(), new Promise((r) => setTimeout(r, 8000))])
    .then(() => post(read()))
    .catch((err) => post({ error: String(err && err.message ? err.message : err), done: true }));
})();
