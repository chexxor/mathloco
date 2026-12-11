// dates-row-measure.js — round-14 §4b/§7's acceptance for the /dates row, measured at the viewport the
// brief names: one <article>, its node budget, its height, and the no-scroll target ("the row, the pressure
// paragraph and the photograph without scrolling" at 1440x900).
//
//   articleCount   document.querySelectorAll('article').length — the brief's === 1
//   articleNodes   every element inside the article (the brief prices a rebuilt row at ~8 nodes; the
//                  shipped shape is the round-10/12 three-lane article, so the number is reported, not
//                  asserted against a target typed here)
//   articleHeight  the article's box height — the brief's acceptance line is <= 220
//   noScroll       the row, the lede and the PS-2 venue photograph all end inside the viewport
//                  (bottom <= innerHeight): the brief's target, one boolean and the three bottoms
//
// Harness contract as the other grill measures: one POST to window.__MEASURE_ENDPOINT. Run through
// design/grill/dist-measure.mjs at 1440x900.
(() => {
  const T0 = Date.now();
  const out = { done: false, errors: [], vw: innerWidth, vh: innerHeight, elapsedMs: 0, facesLoaded: false, articleCount: 0, articleNodes: 0, articleHeight: 0, rowLabel: null, noScroll: null, bottoms: {}, docHeight: 0 };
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
      const articles = [...document.querySelectorAll('article')];
      out.articleCount = articles.length;
      if (articles.length === 1) {
        const a = articles[0];
        out.articleNodes = a.querySelectorAll('*').length + 1;
        const r = a.getBoundingClientRect();
        out.articleHeight = Math.round(r.height * 10) / 10;
        out.bottoms.article = Math.round(r.bottom);
        out.articleTop = Math.round(r.top);
        const h1 = document.querySelector('h1');
        if (h1) out.h1Bottom = Math.round(h1.getBoundingClientRect().bottom);
        out.rowLabel = a.querySelector('[data-row-label]')?.textContent ?? null;
      }
      const lede = document.querySelector('[data-surface="row"] ~ p, main p.max-w-measure');
      if (lede) out.bottoms.lede = Math.round(lede.getBoundingClientRect().bottom);
      const photo = document.querySelector('[data-slot="PS-2"]');
      if (photo) out.bottoms.photo = Math.round(photo.getBoundingClientRect().bottom);
      const bottoms = Object.values(out.bottoms);
      out.noScroll = bottoms.length > 0 && bottoms.every((b) => b <= innerHeight);
      out.docHeight = document.documentElement.scrollHeight;
    } catch (e) {
      out.errors.push('measure threw ' + e.message);
    }
    out.elapsedMs = Date.now() - T0;
    out.done = true;
    return send();
  })();
})();