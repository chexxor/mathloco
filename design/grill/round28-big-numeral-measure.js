// round28-big-numeral-measure.js — measure the §1.3 stamp variants at one viewport.
//   node design/grill/page-measure.mjs design/grill/round-28-big-numeral.html \
//     design/grill/round28-big-numeral-measure.js <width> 1400
// Reports, per variant, the leaf and day-numeral boxes, the month/weekday font sizes,
// the row height, and whether the page overflows horizontally.
(() => {
  const T0 = Date.now();
  const out = { done: false, errors: [], vw: innerWidth, vh: innerHeight, facesLoaded: false, variants: {} };
  let sent = false;
  const send = () => {
    if (sent) return Promise.resolve();
    sent = true;
    return fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) });
  };
  window.addEventListener('error', (e) => { out.errors.push('onerror: ' + e.message); out.done = true; send(); });
  (async () => {
    try {
      await document.fonts.ready;
      out.facesLoaded = true;
      for (const sec of document.querySelectorAll('[data-variant]')) {
        const leaf = sec.querySelector('[data-leaf]');
        const day = sec.querySelector('[data-leaf-day]');
        const month = sec.querySelector('[data-leaf-month]');
        const weekday = sec.querySelector('[data-leaf-weekday]');
        const row = sec.querySelector('article');
        const r = (el) => el ? { w: Math.round(el.getBoundingClientRect().width * 10) / 10, h: Math.round(el.getBoundingClientRect().height * 10) / 10 } : null;
        const fs = (el) => el ? parseFloat(getComputedStyle(el).fontSize) : null;
        out.variants[sec.dataset.variant] = {
          leaf: r(leaf), day: r(day), dayFontPx: fs(day),
          monthFontPx: fs(month), weekdayFontPx: fs(weekday),
          row: r(row), rowHeight: row ? Math.round(row.getBoundingClientRect().height * 10) / 10 : null,
          dayOverflowLeaf: leaf && day ? Math.round((day.getBoundingClientRect().width - leaf.getBoundingClientRect().width) * 10) / 10 : null,
        };
      }
      out.docScrollWidth = document.documentElement.scrollWidth;
      out.hOverflow = document.documentElement.scrollWidth > innerWidth;
    } catch (e) { out.errors.push('measure threw ' + e.message); }
    out.elapsedMs = Date.now() - T0;
    out.done = true;
    send();
  })();
})();
